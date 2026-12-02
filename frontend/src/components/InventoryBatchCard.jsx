import { getExpiryStatus } from "../utils/inventoryFilters";

function formatDate(value) {
  if (!value) {
    return "Non specificata";
  }

  const [year, month, day] = value.split("-");

  return `${day}/${month}/${year}`;
}

export default function InventoryBatchCard({
  batch,
  onEdit,
  onConsume,
  onDiscard
}) {
  const isEmpty = Number(batch.quantity_remaining) <= 0;
  const expiryStatus = getExpiryStatus(batch.expiry_date);
  const canConsume = !isEmpty && expiryStatus !== "expired";
  const expiryLabel = { expired: "Scaduto", expiring_today: "Scade oggi", expiring_soon: "In scadenza", ok: "Scadenza regolare", no_expiry: "Senza scadenza" }[expiryStatus];

  return (
    <article className="inventory-batch-card">
      <div className="inventory-batch-header">
        <h3>{batch.product}</h3>

        <span className="inventory-batch-location">
          {batch.location}
        </span>
      </div>

      <p className="inventory-batch-id">
        Lotto #{batch.batch_id}
      </p>

      <div className="inventory-batch-quantity">
        <strong>
          {batch.quantity_remaining} {batch.unit}
        </strong>

        <span>
          Quantità iniziale:{" "}
          {batch.quantity_initial} {batch.unit}
        </span>
      </div>

      <div className="inventory-batch-details">
        <p>
          <strong>Barcode:</strong>{" "}
          {batch.barcode || "Non disponibile"}
        </p>

        <p>
          <strong>Acquisto:</strong>{" "}
          {formatDate(batch.purchase_date)}
        </p>

        <p>
          <strong>Scadenza:</strong>{" "}
          {formatDate(batch.expiry_date)}
          {!isEmpty && expiryLabel && <span className={"inventory-expiry-label expiry-status " + expiryStatus}> · {expiryLabel}</span>}
        </p>
      </div>

      {isEmpty && (
        <span className="inventory-batch-empty">
          {Number(batch.quantity_discarded)>0 ? "Lotto chiuso" : "Lotto esaurito"}
        </span>
      )}

      {Number(batch.quantity_discarded)>0 && <p className="inventory-batch-id">Quantità scartata: {batch.quantity_discarded} {batch.unit}</p>}

      {onEdit && (
        <button
            type="button"
            className="inventory-edit-button"
            onClick={() => onEdit(batch)}
        >
            Modifica lotto
        </button>
        )}

        {onConsume && canConsume && (
          <button
            type="button"
            className="inventory-consume-button"
            onClick={() => onConsume(batch)}
          >
            Consuma da questo lotto
          </button>
        )}
      {onDiscard && !isEmpty && <button type="button" className="inventory-discard-button" onClick={()=>onDiscard(batch)}>Scarta lotto</button>}
    </article>
  );
}
