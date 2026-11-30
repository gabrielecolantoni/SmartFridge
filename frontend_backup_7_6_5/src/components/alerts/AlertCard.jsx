
import { Link } from "react-router";

import {
  formatNutritionDate,
  formatNutritionNumber
} from "../../utils/nutritionUtils";

const alertLabels = {
  expired: "Scadenza superata",
  expiring_today: "Scade oggi",
  expiring_soon: "Prodotto in scadenza"
};

export default function AlertCard({
  alert,
  onRead,
  busy = false
}) {

  const productName =
    alert.product_name ??
    alert.product ??
    `Prodotto #${alert.product_id}`;

  const unread =
    alert.is_active === true &&
    alert.is_read === false;

  const searchParams = new URLSearchParams({
    search: productName
  });

  return (
    <article
      className={
        `alert-card ${alert.alert_type} ${
          unread ? "unread" : ""
        } ${
          alert.is_active ? "active" : "resolved"
        }`
      }
    >

      <div className="alert-card-header">

        <h3>{productName}</h3>

        {unread && (
          <span
            className="alert-unread-dot"
            aria-label="Notifica non letta"
          />
        )}

      </div>

      <p className="alert-message">
        {alertLabels[alert.alert_type] ??
          alert.alert_type}
      </p>

      <p>
        Lotto #{alert.batch_id}
        {" · "}
        {alert.location}
      </p>

      <p>
        Quantità residua:{" "}
        <strong>
          {formatNutritionNumber(
            alert.quantity_remaining
          )}
          {" "}{alert.unit}
        </strong>
      </p>

      <p>
        Scadenza:{" "}
        {formatNutritionDate(alert.expiry_date)}
      </p>

      <p>
        Stato:{" "}
        {!alert.is_active
          ? "Risolta"
          : alert.is_read
            ? "Letta"
            : "Non letta"}
      </p>

      <div className="alert-card-actions">

        <Link
          to={`/inventory?${searchParams.toString()}`}
          className="expiry-inventory-link"
        >
          Visualizza nell'inventario
        </Link>

        {unread && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onRead(alert.id)}
          >
            Segna come letta
          </button>
        )}

      </div>

    </article>
  );
}
