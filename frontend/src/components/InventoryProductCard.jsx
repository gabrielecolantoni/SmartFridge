
import InventoryBatchCard from "./InventoryBatchCard";
import { getExpiryStatus } from "../utils/inventoryFilters";

function formatDate(value) {
  if (!value) {
    return "Non specificata";
  }

  return value.split("-").reverse().join("/");
}

const quantityFormatter = new Intl.NumberFormat("it-IT", {
  maximumFractionDigits: 3
});

const expiryLabels = {
  expired: "Scaduto",
  expiring_today: "Scade oggi",
  expiring_soon: "In scadenza",
  ok: "Scadenza regolare",
  no_expiry: "Senza scadenza"
};

export default function InventoryProductCard({
  group,
  onEdit,
  onConsumeBatch,
  onConsumeProduct
}) {
    const expiryStatus = getExpiryStatus(
    group.next_expiry_date
  );

  const quantities = Object.entries(group.quantities);

  return (
    <details className="inventory-product-card">

      <summary className="inventory-product-summary">

        <div className="inventory-product-header">
          <h3>{group.product}</h3>

          <span>
            {group.total_batches}{" "}
            {group.total_batches === 1 ? "lotto" : "lotti"}
          </span>
        </div>

        <div className="inventory-product-quantities">
          {quantities.map(([unit, quantity]) => (
            <strong key={unit}>
              {quantityFormatter.format(quantity)} {unit}
            </strong>
          ))}
        </div>

        <div className="inventory-product-info">

          <p className="inventory-product-barcode">
            Barcode: {group.barcode || "Non disponibile"}
          </p>

          <p>
            Posizione: {group.locations.join(", ") || "-"}
          </p>

          <p>
            Lotti attivi: {group.active_batches}
          </p>

          {group.empty_batches > 0 && (
            <p>
              Lotti esauriti: {group.empty_batches}
            </p>
          )}

          {group.active_batches > 0 ? (
            <p className={`expiry-status ${expiryStatus}`}>
              Scadenza più vicina:{" "}
              {formatDate(group.next_expiry_date)}
              {" — "}
              {expiryLabels[expiryStatus]}
            </p>
          ) : (
            <p>Prodotto esaurito</p>
          )}

        </div>

        <span className="inventory-expand-label">
          Dettaglio lotti
        </span>

      </summary>

      <div className="inventory-product-batches">

        {onConsumeProduct &&
          group.product_id != null &&
          group.active_batches > 0 && (
            <button
              type="button"
              className="inventory-consume-button"
              onClick={() => onConsumeProduct(group)}
            >
              Consuma automaticamente (FEFO)
            </button>
        )}

        {group.batches.map(batch => (
          <InventoryBatchCard
            key={batch.batch_id}
            batch={batch}
            onEdit={onEdit}
            onConsume={onConsumeBatch}
          />
        ))}

      </div>

    </details>
  );
}
