
import { useRef, useState } from "react";
import "./InventoryAddForm.css";

function todayLocal() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function InventoryAddForm({ product, onBusyChange }) {
  const saveRef = useRef(false);
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState(product?.nutrition_basis === "100ml" ? "ml" : "g");
  const [location, setLocation] = useState("Dispensa");
  const [purchaseDate, setPurchaseDate] = useState(todayLocal);
  const [expiryDate, setExpiryDate] = useState("");

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  // Supporta entrambe le convenzioni di identificativo
  const productId = product?.id ?? product?.product_id;

  async function handleSubmit(event) {
    event.preventDefault();
    if (saveRef.current) return;

    setMessage("");
    setSuccess(false);

    const parsedQuantity = Number(quantity);

    if (!productId) {
      setMessage("Identificativo prodotto non disponibile.");
      return;
    }

    if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
      setMessage("Inserisci una quantità maggiore di zero.");
      return;
    }

    if (expiryDate && purchaseDate > expiryDate) {
      setMessage(
        "La scadenza non può precedere la data di acquisto."
      );
      return;
    }

    const payload = {
      product_id: productId,
      quantity_initial: parsedQuantity,
      unit,
      location,
      purchase_date: purchaseDate,
      expiry_date: expiryDate || null
    };

    saveRef.current = true;
    setSaving(true);
    onBusyChange?.(true);
    try {

      const response = await fetch("/api/inventory", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        const detail =
          typeof data.detail === "string"
            ? data.detail
            : JSON.stringify(data.detail ?? data);

        throw new Error(
          `Errore ${response.status}: ${detail}`
        );
      }

      setSuccess(true);
      setMessage(
        `Lotto #${data.id} aggiunto correttamente all'inventario!`
      );

      // Prepara il modulo per un eventuale altro lotto
      setQuantity("");
      setExpiryDate("");

    } catch (error) {
      setMessage(
        `Salvataggio non riuscito: ${error.message}`
      );

    } finally {
      saveRef.current = false;
      setSaving(false);
      onBusyChange?.(false);
    }
  }

  return (
    <section className="inventory-form">
      <h2>Aggiungi lotto</h2>

      <p className="inventory-product-name">
        {product?.name || "Prodotto selezionato"}
      </p>

      <form onSubmit={handleSubmit}>
        <fieldset className="inventory-form-grid" disabled={saving}>
          <label className="inventory-quantity-field">
            Quantità
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="any"
              value={quantity}
              onChange={(event) =>
                setQuantity(event.target.value)
              }
              placeholder="Es. 500"
              required
            />
          </label>

          <label className="inventory-unit-field">
            Unità
            <select
              value={unit}
              onChange={(event) =>
                setUnit(event.target.value)
              }
            >
              <option value="g">Grammi (g)</option>
              <option value="ml">Millilitri (ml)</option>
              <option value="pcs">Pezzi (pcs)</option>
            </select>
          </label>

          <label>
            Posizione
            <select
              value={location}
              onChange={(event) =>
                setLocation(event.target.value)
              }
            >
              <option value="Dispensa">Dispensa</option>
              <option value="Frigo">Frigo</option>
            </select>
          </label>

          <label>
            Data di acquisto
            <input
              type="date"
              value={purchaseDate}
              onChange={(event) =>
                setPurchaseDate(event.target.value)
              }
              required
            />
          </label>

          <label className="inventory-full-width">
            Data di scadenza (facoltativa)
            <input
              type="date"
              value={expiryDate}
              onChange={(event) =>
                setExpiryDate(event.target.value)
              }
            />
          </label>
        </fieldset>
        <p className="inventory-expiry-note">Lascia vuoto il campo scadenza se non è disponibile.</p>

        <button
          type="submit"
          className="inventory-submit"
          disabled={saving}
        >
          {saving
            ? "Salvataggio..."
            : "Aggiungi lotto all'inventario"}
        </button>
      </form>

      {message && (
        <p
          className={
            success
              ? "inventory-feedback success"
              : "inventory-feedback error"
          }
          role={success ? "status" : "alert"}
        >
          {message}
        </p>
      )}
    </section>
  );
}
