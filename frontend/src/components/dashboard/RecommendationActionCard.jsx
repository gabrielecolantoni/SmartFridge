
import { Link } from "react-router";

import {
  getRecommendationProductName,
  getDaysMessage,
  PRIORITY_LABELS
} from "../../utils/recommendationUtils";

import {
  formatNutritionNumber,
  formatNutritionDate
} from "../../utils/nutritionUtils";

export default function RecommendationActionCard({
  item
}) {

  const name = getRecommendationProductName(item);

  const params = new URLSearchParams({
    search: name
  });

  const expired =
    item.priority === "expired" ||
    Number(item.days_remaining) < 0;

  const consumeFirst =
    item.action === "consume_first" &&
    !expired;

  const unread =
    item.alert_active === true &&
    item.alert_read === false;

  return (
    <article className="recommendation-card">

      <div className="recommendation-header">

        <h3>{name}</h3>

        <span
          className={
            `recommendation-priority ${item.priority}`
          }
        >
          {PRIORITY_LABELS[item.priority] ??
            item.priority}
        </span>

      </div>

      <p>
        Lotto #{item.batch_id}
        {" · "}
        {item.location}
      </p>

      <strong className="recommendation-quantity">

        {formatNutritionNumber(
          item.quantity ??
          item.quantity_remaining
        )}

        {" "}{item.unit}

      </strong>

      <p>
        Scadenza:{" "}
        {formatNutritionDate(item.expiry_date)}
      </p>

      <p>{getDaysMessage(item.days_remaining)}</p>

      <p className="recommendation-suggestion">

        {expired
          ? "Verifica il prodotto scaduto."
          : consumeFirst
            ? "Utilizza prima questo lotto, se idoneo al consumo."
            : "Controlla il lotto nell'inventario."}

      </p>

      {unread && (
        <p className="recommendation-alert">
          Notifica associata non letta
        </p>
      )}

      <Link
        to={`/inventory?${params.toString()}`}
        className="expiry-inventory-link"
      >
        Apri nell'inventario
      </Link>

      {item.alert_id != null && (
        <Link
          to="/alerts"
          className="expiry-inventory-link"
        >
          Apri centro notifiche
        </Link>
      )}

    </article>
  );
}
