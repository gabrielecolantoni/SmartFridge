
import { useState } from "react";
import { updateInventoryBatch } from "../services/inventory";

export default function InventoryEditForm({
  batch,
  onSaved,
  onCancel
}) {
  const [location, setLocation] = useState(
    batch.location ?? "Dispensa"
  );

  const [purchaseDate, setPurchaseDate] = useState(
    batch.purchase_date ?? ""
  );

  const [expiryDate, setExpiryDate] = useState(
    batch.expiry_date ?? ""
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving) return;

    setError("");

    if (!purchaseDate) {
      setError("Inserisci la data di acquisto.");
      return;
    }

    if (expiryDate && expiryDate < purchaseDate) {
      setError(
        "La scadenza non può precedere la data di acquisto."
      );
      return;
    }

    // Inviamo soltanto i campi effettivamente modificati
    const payload = {};

    if (location !== batch.location) {
      payload.location = location;
    }

    if (purchaseDate !== batch.purchase_date) {
      payload.purchase_date = purchaseDate;
    }

    const normalizedExpiry = expiryDate || null;

    if (
      normalizedExpiry !== (batch.expiry_date ?? null)
    ) {
      payload.expiry_date = normalizedExpiry;
    }

    if (Object.keys(payload).length === 0) {
      setError("Non è stata effettuata alcuna modifica.");
      return;
    }

    try {
      setSaving(true);

      const updatedBatch = await updateInventoryBatch(
        batch.batch_id,
        payload
      );

      onSaved(updatedBatch);

    } catch (error) {
      setError(error.message);

    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="inventory-edit-form">

      <h3>Modifica lotto #{batch.batch_id}</h3>

      <p>{batch.product}</p>

      <p>
        Quantità disponibile:{" "}
        <strong>
          {batch.quantity_remaining} {batch.unit}
        </strong>
      </p>

      <form onSubmit={handleSubmit}>

        <fieldset disabled={saving}>

          <label>
            Posizione
            <select
              value={location}
              onChange={event =>
                setLocation(event.target.value)
              }
              required
            >
              <option value="Dispensa">Dispensa</option>
              <option value="Frigo">Frigo</option>

              {batch.location &&
                !["Frigo", "Dispensa"].includes(
                  batch.location
                ) && (
                  <option value={batch.location}>
                    {batch.location}
                  </option>
                )}
            </select>
          </label>

          <label>
            Data di acquisto
            <input
              type="date"
              value={purchaseDate}
              onChange={event =>
                setPurchaseDate(event.target.value)
              }
              required
            />
          </label>

          <label>
            Data di scadenza
            <input
              type="date"
              value={expiryDate}
              onChange={event =>
                setExpiryDate(event.target.value)
              }
            />
          </label>

          <button
            type="button"
            onClick={() => setExpiryDate("")}
          >
            Rimuovi scadenza
          </button>

          <div className="inventory-edit-actions">

            <button
              type="button"
              onClick={onCancel}
            >
              Annulla
            </button>

            <button type="submit">
              {saving
                ? "Salvataggio..."
                : "Salva modifiche"}
            </button>

          </div>

        </fieldset>

      </form>

      {error && (
        <p className="inventory-error" role="alert">
          {error}
        </p>
      )}

    </section>
  );
}
