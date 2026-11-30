
import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";

import {
  BarcodeFormat,
  DecodeHintType,
  NotFoundException
} from "@zxing/library";

import "../App.css";
import "./ScannerPage.css";
import SfIcon from "../components/SfIcon";
import { formatNutritionNumber } from "../utils/nutritionUtils";

import InventoryAddForm from "../components/InventoryAddForm";
import BarcodeFreeProducts from "../components/BarcodeFreeProducts";
import ProductEditPanel from "../components/ProductEditPanel";
const CAMERA_STORAGE_KEY = "smartfridge_camera_id";

import {
  lookupBarcode,
  isUnknownBarcode
} from "../services/barcode";

import UnknownBarcodeCard
  from "../components/UnknownBarcodeCard";

export default function ScannerPage() {
  const videoRef = useRef(null);
  const controlsRef = useRef(null);
  const scanningRef = useRef(false);
  const cameraRequestRef = useRef(false);
  const [cameraPending, setCameraPending] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const lookupRef = useRef(false);
  const creationRef = useRef(false);
  const [creationBusy, setCreationBusy] = useState(false);
  const [showBarcodeFree, setShowBarcodeFree] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);

  function handleCreationBusy(busy) {
    creationRef.current = busy;
    setCreationBusy(busy);
  }

  function showCatalogProduct(selected, feedback) {
    setProduct({ ...selected, nutrition: {
      kcal: selected.kcal_100g,
      protein: selected.protein_100g,
      carbs: selected.carbs_100g,
      fat: selected.fat_100g
    }});
    setBarcode(selected.barcode ?? "");
    setUnknownBarcode(null);
    setShowBarcodeFree(false);
    setEditingProductId(null);
    setMessage(feedback);
  }

  function handleProductCreated(created) {
    showCatalogProduct(created, "Prodotto salvato! Ora puoi aggiungere un lotto.");
  }

  function openBarcodeFree() {
    if (lookupRef.current || creationRef.current || cameraRequestRef.current || editingProductId !== null) return;
    stopScanner();
    setBarcode("");
    setProduct(null);
    setUnknownBarcode(null);
    setMessage("");
    setManualOpen(false);
    setShowBarcodeFree(true);
  }

  const [scanning, setScanning] = useState(false);
  const [barcode, setBarcode] = useState("");
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [cameras, setCameras] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState(() => {
    try {
        return localStorage.getItem(CAMERA_STORAGE_KEY) || "";
    } catch {
        return "";
    }
    });
  const [cameraInfo, setCameraInfo] = useState("");
  const [unknownBarcode, setUnknownBarcode] =
  useState(null);
  // ===== RILEVAMENTO AUTOMATICO FOTOCAMERE =====
  // INSERISCI QUI IL NUOVO useEffect

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      return;
    }

    BrowserMultiFormatReader.listVideoInputDevices()
      .then(devices => {
        setCameras(devices);
      })
      .catch(error => {
        console.debug(
          "Rilevamento iniziale fotocamere:",
          error
        );
      });
  }, []);


  function handleCameraChange(deviceId) {
    // Se la scansione è in corso, la interrompiamo
    stopScanner();

    setSelectedCamera(deviceId);

    try {
        if (deviceId) {
        localStorage.setItem(
            CAMERA_STORAGE_KEY,
            deviceId
        );

        setCameraInfo(
            "Fotocamera preferita salvata"
        );
        } else {
        localStorage.removeItem(
            CAMERA_STORAGE_KEY
        );

        setCameraInfo(
            "Selezione automatica ripristinata"
        );
        }
    } catch {
        setCameraInfo(
        "Fotocamera selezionata, ma preferenza non salvata"
        );
    }
    }



  function stopScanner() {
    scanningRef.current = false;
    controlsRef.current?.stop();
    controlsRef.current = null;
    setScanning(false);
  }

  useEffect(() => {
    return () => {
      scanningRef.current = false;
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, []);

  async function lookupProduct(code) {

    if (lookupRef.current || creationRef.current || editingProductId !== null) {
      return;
    }

    const normalizedCode = String(code ?? "").trim();

    if (!normalizedCode) {
      setMessage("Inserisci un codice a barre.");
      return;
    }

    lookupRef.current = true;
    setShowBarcodeFree(false);
    setUnknownBarcode(null);
    stopScanner();

    setBarcode(normalizedCode);
    setProduct(null);
    setLoading(true);
    setMessage("");

    try {

      const data = await lookupBarcode(
        normalizedCode
      );

      const foundProduct = data?.product;

      if (
        !foundProduct ||
        (foundProduct.id ??
          foundProduct.product_id) == null
      ) {
        throw new Error(
          "Risposta del catalogo non valida."
        );
      }

      setManualOpen(false);
      setProduct(foundProduct);
      setMessage("Prodotto trovato!");

    } catch (error) {

      if (isUnknownBarcode(error)) {

        setManualOpen(false);
        setUnknownBarcode(normalizedCode);

        return;
      }

      console.error(
        "Errore ricerca prodotto:",
        error
      );

      setMessage(
        error.message ||
        "Impossibile recuperare il prodotto."
      );

    } finally {

      lookupRef.current = false;
      setLoading(false);

    }
  }


  async function startScanner() {
    if (lookupRef.current || creationRef.current || cameraRequestRef.current || editingProductId !== null) {
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
        setMessage(
        "Fotocamera non disponibile. Verifica HTTPS e permessi."
        );
        return;
    }

    stopScanner();

    setBarcode("");
    setProduct(null);
    setUnknownBarcode(null);
    setShowBarcodeFree(false);
    setMessage("Avvio della fotocamera...");

    cameraRequestRef.current = true;
    setCameraPending(true);
    setManualOpen(false);
    scanningRef.current = true;
    setScanning(true);

    try {
        const hints = new Map();

        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
        BarcodeFormat.EAN_13,
        BarcodeFormat.EAN_8,
        BarcodeFormat.UPC_A,
        BarcodeFormat.UPC_E,
        BarcodeFormat.CODE_128
        ]);

        const reader = new BrowserMultiFormatReader(hints);

        const constraints = {
        audio: false,
        video: {
        ...(selectedCamera
            ? { deviceId: { exact: selectedCamera } }
            : { facingMode: { ideal: "environment" } }
        ),
        width: { ideal: 1280 },
        height: { ideal: 720 }
        }
        };

        const controls = await reader.decodeFromConstraints(
        constraints,
        videoRef.current,
        (result, error, controls) => {
            if (!scanningRef.current) return;

            if (result) {
            const code = result.getText();

            console.log("Barcode rilevato:", code);

            setMessage(`Barcode rilevato: ${code}`);

            scanningRef.current = false;
            controls.stop();

            lookupProduct(code);
            }

            if (
            error &&
            !(error instanceof NotFoundException)
            ) {
            console.debug(
                "ZXing decode:",
                error.name,
                error.message
            );
            }
        }
        );

        if (scanningRef.current) {
        controlsRef.current = controls;
        const track = videoRef.current?.srcObject
      ?.getVideoTracks()[0];

    if (track) {
      const settings = track.getSettings();

      setCameraInfo(
        `Fotocamera: ${track.label} | ` +
        `Risoluzione: ${settings.width}x${settings.height}`
      );
    }
        setMessage(
            "Fotocamera attiva. Inquadra il barcode."
        );
        } else {
        controls.stop();
        }

    } catch (error) {
        stopScanner();

        console.error("Errore fotocamera:", error);

        setMessage(
        "Errore fotocamera: " + error.message
        );
    } finally {
      cameraRequestRef.current = false;
      setCameraPending(false);
    }
  }



async function loadCameras() {
  if (cameraRequestRef.current || scanningRef.current || lookupRef.current || creationRef.current || editingProductId !== null) return;
  cameraRequestRef.current = true;
  setCameraPending(true);
  try {
    // Richiede il permesso di utilizzare la fotocamera
    const stream =
      await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false
      });

    stream.getTracks().forEach(track => track.stop());

    const devices =
      await BrowserMultiFormatReader.listVideoInputDevices();

    setCameras(devices);

    // Controlliamo se il deviceId salvato esiste ancora
    let savedCamera = "";

    try {
      savedCamera =
        localStorage.getItem(CAMERA_STORAGE_KEY) || "";
    } catch {
      savedCamera = selectedCamera;
    }

    const cameraExists = devices.some(
      camera => camera.deviceId === savedCamera
    );

    if (savedCamera && cameraExists) {
      setSelectedCamera(savedCamera);

      const camera = devices.find(
        camera => camera.deviceId === savedCamera
      );

      setCameraInfo(
        `Fotocamera preferita: ${camera.label}`
      );

    } else if (savedCamera) {
      // Il dispositivo salvato non è più disponibile
      setSelectedCamera("");

      try {
        localStorage.removeItem(CAMERA_STORAGE_KEY);
      } catch {
        // Il browser potrebbe bloccare localStorage
      }

      setCameraInfo(
        "Fotocamera salvata non disponibile. " +
        "Seleziona nuovamente il dispositivo."
      );

    } else {
      setCameraInfo(
        `Fotocamere disponibili: ${devices.length}`
      );
    }

  } catch (error) {
    setMessage(
      "Errore rilevamento fotocamere: " +
      error.message
    );
  } finally {
    cameraRequestRef.current = false;
    setCameraPending(false);
  }
}




  const hasResult = Boolean(product || unknownBarcode || showBarcodeFree);
  const locked = loading || creationBusy || editingProductId !== null;
  const actionLocked = locked || cameraPending;

  return (
    <section className="scanner-page">
      <header className="scanner-heading">
        <div>
          <h2>Scansiona prodotto</h2>
          <p>Inquadra un barcode o scegli un alimento dal catalogo.</p>
        </div>
      </header>

      <section className={"panel scanner-capture" + (hasResult && !scanning ? " has-result" : "")}>
        <div className="camera scanner-camera">
          <video ref={videoRef} autoPlay muted playsInline />
          {scanning ? (
            <div className="scanner-guide" aria-hidden="true">
              <div className="scanner-reticle"><i/><i/><i/><i/><span/></div>
            </div>
          ) : (
            <div className="placeholder scanner-placeholder">
              <SfIcon name="scan" size={44}/>
              <strong>Fotocamera non attiva</strong>
              <span>Avvia la fotocamera per leggere un barcode.</span>
            </div>
          )}
          {scanning && <span className="scanner-camera-label">Scansione attiva</span>}
        </div>
        <button type="button" className="primary scanner-start"
          disabled={locked || (cameraPending && !scanning)}
          onClick={scanning ? stopScanner : startScanner}>
          <SfIcon name="scan" size={20}/>
          {scanning ? "Ferma scansione" : hasResult ? "Nuova scansione" : cameraPending ? "Attendi..." : "Avvia fotocamera"}
        </button>
        <details className="scanner-disclosure">
          <summary><SfIcon name="settings" size={19}/> Fotocamera e impostazioni <span aria-hidden="true">⌄</span></summary>
          <div className="camera-settings">
            <button type="button" disabled={actionLocked || scanning} onClick={loadCameras}>Rileva fotocamere</button>
            {cameras.length > 0 && (
              <label>Fotocamera preferita
                <select value={selectedCamera} disabled={actionLocked} onChange={event => handleCameraChange(event.target.value)}>
                  <option value="">Fotocamera automatica</option>
                  {cameras.map((camera, index) => (
                    <option key={camera.deviceId || index} value={camera.deviceId}>
                      {camera.label || `Fotocamera ${index + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {cameraInfo && <p role="status">{cameraInfo}</p>}
          </div>
        </details>

        <div className="scanner-disclosure scanner-manual">
          <button type="button" className="scanner-disclosure-button" aria-expanded={manualOpen}
            aria-controls="scanner-manual-form" disabled={actionLocked}
            onClick={() => setManualOpen(previous => !previous)}>
            <SfIcon name="keyboard" size={19}/> Inserisci barcode manualmente <span aria-hidden="true">{manualOpen ? "⌃" : "⌄"}</span>
          </button>
          <form id="scanner-manual-form" hidden={!manualOpen}
            onSubmit={event => {
              event.preventDefault();
              if (actionLocked) return;
              const code = barcode.trim();
              if (code) lookupProduct(code);
            }}>
            <label htmlFor="barcode">Codice a barre</label>
            <div className="input-row">
              <input id="barcode" type="text" inputMode="numeric" placeholder="Codice EAN / UPC"
                value={barcode} onChange={event => setBarcode(event.target.value)} disabled={actionLocked} required />
              <button type="submit" disabled={actionLocked}>Cerca</button>
            </div>
          </form>
        </div>
        <button type="button" className="scanner-disclosure-button scanner-no-barcode"
          disabled={actionLocked || showBarcodeFree} onClick={openBarcodeFree}>
          <SfIcon name="food" size={19}/> Prodotto senza barcode <SfIcon name="arrow" size={18}/>
        </button>

        {loading && <p className="scanner-status" role="status">Ricerca prodotto...</p>}
        {message && <p className="scanner-status" role="status">{message}</p>}
      </section>

      {showBarcodeFree && (
        <BarcodeFreeProducts
          onSelect={selected => showCatalogProduct(selected, "Prodotto selezionato. Ora puoi aggiungere un lotto.")}
          onCreated={handleProductCreated}
          onClose={() => setShowBarcodeFree(false)}
          onBusyChange={handleCreationBusy}
        />
      )}

      {product && (
        <section className="panel product scanner-product">
          <div className="scanner-product-header">
          {product.image_url && (
            <img
              src={product.image_url}
              alt={product.name}
            />
          )}

          <div>
            <h2>{product.name}</h2>
            <p>{product.brand || "Marca non disponibile"}</p>
            <p>Barcode: {product.barcode ?? "Non presente"}</p>
          </div>

          </div>
          <h3>Valori nutrizionali per {product.nutrition_basis === "100ml" ? "100 ml" : "100 g"}</h3>


          <div className="nutrition">

            <div>
              <strong>
                {formatNutritionNumber(product.nutrition?.kcal)}
              </strong>
              <span>kcal</span>
            </div>

            <div>
              <strong>
                {formatNutritionNumber(product.nutrition?.protein)}
              </strong>
              <span>Proteine (g)</span>
            </div>

            <div>
              <strong>
                {formatNutritionNumber(product.nutrition?.carbs)}
              </strong>
              <span>Carboidrati (g)</span>
            </div>

            <div>
              <strong>
                {formatNutritionNumber(product.nutrition?.fat)}
              </strong>
              <span>Grassi (g)</span>
            </div>

          </div>

          <button type="button" disabled={creationBusy || editingProductId !== null}
            onClick={() => {
              if (!creationRef.current) setEditingProductId(product.id ?? product.product_id);
            }}>
            Modifica prodotto
          </button>
        </section>
      )}

      {editingProductId !== null && (
        <ProductEditPanel
          key={editingProductId}
          productId={editingProductId}
          onSaved={updated => showCatalogProduct(updated, "Prodotto aggiornato correttamente.")}
          onCancel={() => setEditingProductId(null)}
          onBusyChange={handleCreationBusy}
        />
      )}

      {product && editingProductId === null && (
        <InventoryAddForm
            key={product.id ?? product.product_id ?? product.barcode}
            product={product}
            onBusyChange={handleCreationBusy}
        />
       )}

      {unknownBarcode && (
        <UnknownBarcodeCard
          key={unknownBarcode}
          barcode={unknownBarcode}
          onCreated={handleProductCreated}
          onBusyChange={handleCreationBusy}
        />
      )}
    </section>
  );
}
