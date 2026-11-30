
import { Link } from "react-router";

import {
  formatNutritionNumber,
  formatNutritionDate
} from "../../utils/nutritionUtils";

function getExpiryMessage(batch) {

  if (!batch.expiry_date) {
    return "Senza scadenza";
  }

  if (
    batch.days_remaining == null ||
    !Number.isFinite(Number(batch.days_remaining))
  ) {
    return "Giorni rimanenti non disponibili";
  }

  const days = Number(batch.days_remaining);

  if (days < 0) {

    const elapsed = Math.abs(days);

    return elapsed === 1
      ? "Scaduto da 1 giorno"
      : `Scaduto da ${elapsed} giorni`;

  }

  if (days === 0) {
    return "Scade oggi";
  }

  if (days === 1) {
    return "Scade domani";
  }

  return `Scade tra ${days} giorni`;
}

export default function ExpiryBatchCard({
  batch
}) {

  const productName =
    batch.product_name ??
    batch.product ??
    `Prodotto #${batch.product_id}`;

  const searchParams = new URLSearchParams({
    search: productName
  });

  return (
    <article
      className={
        `expiry-batch-card ${batch.status}`
      }
    >

      <div className="expiry-batch-header">

        <h3>{productName}</h3>

        <strong>
          {formatNutritionNumber(
            batch.quantity_remaining
          )}
          {" "}
          {batch.unit}
        </strong>

      </div>

      <p>
        Lotto #{batch.batch_id}
        {" · "}
        {batch.location}
      </p>

      <p>
        Scadenza:{" "}
        {formatNutritionDate(batch.expiry_date)}
      </p>

      <p className={`expiry-status ${batch.status}`}>
        {getExpiryMessage(batch)}
      </p>

      <Link
        className="expiry-inventory-link"
        to={`/inventory?${searchParams.toString()}`}
      >
        Visualizza nell'inventario
      </Link>

    </article>
  );
}
