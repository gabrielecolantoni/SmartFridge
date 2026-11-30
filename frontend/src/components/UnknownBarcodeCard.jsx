import { useEffect, useRef, useState } from "react";
import { lookupOpenFoodFacts, isOffNotFound } from "../services/products";
import ProductForm from "./ProductForm";

export default function UnknownBarcodeCard({ barcode, onCreated, onBusyChange }) {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const request = useRef(null);

  useEffect(() => () => {
    request.current?.abort();
  }, []);

  async function search() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setMessage("");
    setForm(null);
    onBusyChange?.(true);
    try {
      const result = await lookupOpenFoodFacts(barcode, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (!result || result.barcode !== barcode || typeof result.name !== "string") {
        throw new Error("Risposta Open Food Facts non valida.");
      }
      setForm({ initial: result, imported: true });
    } catch (error) {
      if (controller.signal.aborted) return;
      setMessage(isOffNotFound(error)
        ? "Prodotto assente da Open Food Facts. Puoi registrarlo manualmente."
        : "Ricerca esterna non riuscita: " + error.message + ". Puoi riprovare o inserire i dati manualmente.");
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setLoading(false);
        onBusyChange?.(false);
      }
    }
  }

  return (
    <section className="unknown-barcode-card">
      <h3>Prodotto non riconosciuto</h3>
      <p>Il prodotto non è ancora presente nel catalogo locale.</p>
      <div className="unknown-barcode-value">
        <span>Barcode rilevato</span>
        <strong>{barcode}</strong>
      </div>
      {!form && (
        <div className="product-create-actions">
          <button type="button" disabled={loading} onClick={search}>
            {loading ? "Ricerca in corso..." : "Cerca su Open Food Facts"}
          </button>
          <button type="button" disabled={loading} onClick={() => {
            setMessage("");
            setForm({ initial: {}, imported: false });
          }}>Inserisci manualmente</button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {form && (
        <ProductForm barcode={barcode} initial={form.initial} imported={form.imported}
          onCreated={onCreated} onBusyChange={onBusyChange}
          onCancel={() => { setForm(null); setMessage(""); }} />
      )}
    </section>
  );
}
