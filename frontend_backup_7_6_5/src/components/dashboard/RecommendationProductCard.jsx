
import { Link } from "react-router";

import {
  formatNutritionNumber,
  formatNutritionDate
} from "../../utils/nutritionUtils";

import {
  PRIORITY_LABELS,
  getDaysMessage,
  getRecommendationProductName
} from "../../utils/recommendationUtils";

export default function RecommendationProductCard({
  product
}) {

  const name = getRecommendationProductName(product);

  const total = Number(product.total_quantity);
  const priority = Number(product.priority_quantity);

  const percentage =
    Number.isFinite(total) &&
    Number.isFinite(priority) &&
    total > 0
      ? Math.min(
          100,
          Math.max(0, priority / total * 100)
        )
      : 0;

  const params = new URLSearchParams({
    search: name
  });

    const priorityBatchCount = Array.isArray(
    product.priority_batches
    )
    ? product.priority_batches.length
    : product.priority_batches ?? "N/D";

    const totalBatchCount = Array.isArray(
    product.total_batches
    )
    ? product.total_batches.length
    : product.total_batches ?? "N/D";

  return (
    <article className="recommendation-card">

      <div className="recommendation-header">

        <h3>{name}</h3>

        <span
          className={
            `recommendation-priority ${product.priority}`
          }
        >
          {PRIORITY_LABELS[product.priority] ??
            product.priority}
        </span>

      </div>

      <div className="recommendation-quantities">

        <div>
          <span>Quantità prioritaria</span>

          <strong>
            {formatNutritionNumber(
              product.priority_quantity
            )}
            {" "}{product.unit}
          </strong>
        </div>

        <div>
          <span>Quantità totale</span>

          <strong>
            {formatNutritionNumber(
              product.total_quantity
            )}
            {" "}{product.unit}
          </strong>
        </div>

      </div>

      <div
        className="dashboard-progress"
        role="progressbar"
        aria-label="Percentuale quantità prioritaria"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
      >
        <div
          className="recommendation-progress-fill"
          style={{
            width: `${percentage}%`
          }}
        />
      </div>

      <p>
        {formatNutritionNumber(percentage)}%
        della quantità totale
      </p>

      <p>
        Lotti prioritari: {priorityBatchCount}
        {" / "}
        {totalBatchCount}
      </p>


        {Array.isArray(product.priority_batches) &&
        product.priority_batches.length > 0 && (

            <details className="recommendation-batches">

            <summary>
                Visualizza lotti prioritari
            </summary>

            {product.priority_batches.map(batch => (

                <div
                key={batch.batch_id}
                className="recommendation-batch-detail"
                >

                <strong>Lotto #{batch.batch_id}</strong>

                <p>Posizione: {batch.location}</p>

                <p>
                    Quantità:{" "}
                    {formatNutritionNumber(batch.quantity)}
                    {" "}{batch.unit ?? product.unit}
                </p>

                <p>
                    Scadenza:{" "}
                    {formatNutritionDate(batch.expiry_date)}
                </p>

                <p>
                    {getDaysMessage(batch.days_remaining)}
                </p>

                </div>

            ))}

            </details>

        )}


      <p>
        Prossima scadenza:{" "}
        {formatNutritionDate(product.next_expiry_date)}
      </p>

      <p>
        {getDaysMessage(product.days_to_next_expiry)}
      </p>

      {Number(product.expired_quantity) > 0 && (
        <p className="recommendation-expired">

          Quantità scaduta da verificare:{" "}

          {formatNutritionNumber(
            product.expired_quantity
          )}

          {" "}{product.unit}

        </p>
      )}

      <Link
        to={`/inventory?${params.toString()}`}
        className="expiry-inventory-link"
      >
        Visualizza nell'inventario
      </Link>

    </article>
  );
}
