
import { useEffect, useRef, useState } from "react";

import {
  createConsumption,
  createFefoConsumption
} from "../services/consumptions";

import {
  getExpiryStatus
} from "../utils/inventoryFilters";

export default function ConsumptionForm({
  selection,
  batches,
  onSaved,
  onCancel
}) {
  const isFefo = selection.mode === "fefo";
  const item = selection.item;

  const formRef = useRef(null);
  const submittingRef = useRef(false);

  // Recuperiamo tutti i lotti idonei,
  // indipendentemente dai filtri della pagina
  const eligibleBatches = batches.filter(batch => {

    if (Number(batch.quantity_remaining) <= 0) {
      return false;
    }

    if (
      getExpiryStatus(batch.expiry_date) === "expired"
    ) {
      return false;
    }

    if (isFefo) {
      return batch.product_id === item.product_id;
    }

    return batch.batch_id === item.batch_id;
  });

  const units = [
    ...new Set(
      eligibleBatches.map(batch => batch.unit)
    )
  ];

  const [unit, setUnit] = useState(
    isFefo ? units[0] || "" : item.unit
  );

  const [quantity, setQuantity] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const available = eligibleBatches
    .filter(batch => batch.unit === unit)
    .reduce(
      (total, batch) =>
        total + Number(batch.quantity_remaining),
      0
    );

  const parsedQuantity = Number(quantity);

  const quantityValid =
    quantity.trim() !== "" &&
    Number.isFinite(parsedQuantity) &&
    parsedQuantity > 0 &&
    parsedQuantity <= available;

  const formatter = new Intl.NumberFormat("it-IT", {
    maximumFractionDigits: 3
  });

  useEffect(() => {
    formRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();

    if (submittingRef.current) return;

    setError("");

    if (!quantityValid) {
      setError("Inserisci una quantità valida.");
      return;
    }

    if (isFefo && item.product_id == null) {
      setError("Identificativo prodotto non disponibile.");
      return;
    }

    if (!isFefo && item.batch_id == null) {
      setError("Identificativo lotto non disponibile.");
      return;
    }

    submittingRef.current = true;
    setSaving(true);

    try {
      let result;

      if (isFefo) {
        result = await createFefoConsumption({
          product_id: item.product_id,
          quantity: parsedQuantity,
          unit: unit,
          include_expired: false
        });

      } else {
        result = await createConsumption({
          batch_id: item.batch_id,
          quantity: parsedQuantity
        });
      }

      onSaved(result, selection.mode);

    } catch (error) {
      setError(error.message);

    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <section
      ref={formRef}
      className="consumption-form"
    >

      <h3>
        {isFefo
          ? "Consumo automatico FEFO"
          : `Consuma lotto #${item.batch_id}`}
      </h3>

      <p>{item.product}</p>

      {isFefo && (
        <p>
          Verranno utilizzati i lotti con scadenza
          più vicina, considerando tutte le
          posizioni dell'inventario.
        </p>
      )}

      <form onSubmit={handleSubmit}>

        <fieldset disabled={saving}>

          <label>
            Unità di misura

            <select
              value={unit}
              disabled={!isFefo || units.length <= 1}
              onChange={event => {
                setUnit(event.target.value);
                setQuantity("");
                setError("");
              }}
            >
              {units.length === 0 && (
                <option value="">
                  Nessuna disponibilità
                </option>
              )}

              {units.map(value => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <p>
            Disponibilità:{" "}
            <strong>
              {formatter.format(available)} {unit}
            </strong>
          </p>

          <label>
            Quantità da consumare

            <input
              type="number"
              step="any"
              min="0"
              max={available}
              value={quantity}
              onChange={event => {
                setQuantity(event.target.value);
                setError("");
              }}
              placeholder="Es. 100"
              required
            />
          </label>

          {parsedQuantity > available && (
            <p className="inventory-error">
              Quantità disponibile insufficiente.
            </p>
          )}

          {available === 0 && (
            <p>
              Nessun lotto idoneo al consumo.
            </p>
          )}

          {quantityValid && (
            <p>
              Quantità residua prevista:{" "}
              <strong>
                {formatter.format(
                  available - parsedQuantity
                )} {unit}
              </strong>
            </p>
          )}

          <div className="consumption-actions">

            <button
              type="button"
              onClick={onCancel}
            >
              Annulla
            </button>

            <button
              type="submit"
              disabled={!quantityValid || saving}
            >
              {saving
                ? "Registrazione..."
                : "Conferma consumo"}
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
