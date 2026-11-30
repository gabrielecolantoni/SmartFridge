
const numberFormatter = new Intl.NumberFormat("it-IT", {
  maximumFractionDigits: 2
});

function formatNumber(value) {
  if (value == null || !Number.isFinite(Number(value))) {
    return "N/D";
  }

  return numberFormatter.format(Number(value));
}

function formatDateTime(value) {
  if (!value) return "Non disponibile";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Data non valida";
  }

  return date.toLocaleString("it-IT", {
    timeZone: "Europe/Rome",
    dateStyle: "short",
    timeStyle: "short"
  });
}

export default function ConsumptionHistoryCard({
  event,
  onCancelEvent,
  cancelBusy = false
}) {

  const eventId =
    event.event_id ??
    event.consumption_id ??
    event.id;

  const nutrition = event.nutrition ?? event;

  const productName =
    event.product_name ??
    (
      typeof event.product === "string"
        ? event.product
        : event.product?.name
    ) ??
    `${event.product_id ?? "N/D"}`;

  const cancelled = event.is_cancelled === true;

  const canCancel =
    event.is_cancelled === false &&
    eventId != null;

  const consumptionType = event.operation_id
    ? "FEFO"
    : "Manuale";

  return (
    <article
      className={
        `consumption-history-card ${
          cancelled ? "cancelled" : ""
        }`
      }
    >

      <div className="history-card-header">

        <h3>{productName}</h3>

        <span className="history-type">
          {consumptionType}
        </span>

      </div>

      <p>
        Evento #{eventId ?? "N/D"}
        {" · "}
        Lotto #{event.batch_id ?? "N/D"}
      </p>

      <div className="history-quantity">

        <strong>
          {formatNumber(event.quantity)} {event.unit}
        </strong>

      </div>

      <p>
        Consum ato il:{" "}
        {formatDateTime(event.consumed_at)}
      </p>

      <p>
        Stato:{" "}
        {event.is_cancelled == null
          ? "Non disponibile"
          : cancelled
            ? "Annullato"
            : "Attivo"}
      </p>

      {cancelled && (
        <p className="history-cancelled">
          Annullato il:{" "}
          {formatDateTime(event.cancelled_at)}
        </p>
      )}

      <div className="history-nutrition">

        <div>
          <span>Calorie</span>
          <strong>
            {formatNumber(nutrition.kcal)} kcal
          </strong>
        </div>

        <div>
          <span>Proteine</span>
          <strong>
            {formatNumber(nutrition.protein)} g
          </strong>
        </div>

        <div>
          <span>Carboidrati</span>
          <strong>
            {formatNumber(nutrition.carbs)} g
          </strong>
        </div>

        <div>
          <span>Grassi</span>
          <strong>
            {formatNumber(nutrition.fat)} g
          </strong>
        </div>

      </div>

      {event.operation_id && (
        <p className="history-operation-id">
          Operazione FEFO: {event.operation_id}
        </p>
      )}

      {onCancelEvent && canCancel && (
        <button
          type="button"
          className="history-cancel-button"
          disabled={cancelBusy}
          onClick={() => onCancelEvent(event)}
        >
          {event.operation_id
            ? "Annulla singolo evento FEFO"
            : "Annulla consumo"}
        </button>
      )}

      {cancelled && (
        <p className="history-cancelled">
          Consumo annullato.
          Escluso dai totali nutrizionali.
        </p>
      )}

    </article>
  );
}
