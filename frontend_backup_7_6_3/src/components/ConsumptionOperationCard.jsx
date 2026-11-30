
import { useState, useRef } from "react";

import ConsumptionHistoryCard
  from "./ConsumptionHistoryCard";

import {
  getConsumptionOperation
} from "../services/consumptions";

import {
  getEventId
} from "../utils/consumptionGrouping";

const formatter = new Intl.NumberFormat("it-IT", {
  maximumFractionDigits: 2
});

function formatNumber(value) {
  if (
    value == null ||
    !Number.isFinite(Number(value))
  ) {
    return "N/D";
  }

  return formatter.format(Number(value));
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

const statusLabels = {
  active: "Attiva",
  partially_cancelled: "Parzialmente annullata",
  cancelled: "Annullata",
  unknown: "Stato non disponibile"
};

export default function ConsumptionOperationCard({
  operation,
  showCancelled,
  onCancelEvent,
  onCancelOperation,
  cancelBusy = false
}) {

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadingRef = useRef(false);

  // Utilizziamo i dati ufficiali del backend
  // quando il dettaglio è stato caricato.
  const display = detail ?? operation;

  const canCancelOperation =
    Boolean(operation.operation_id) &&
    (
      display.status === "active" ||
      display.status === "partially_cancelled"
    );

  const nutrition = display.nutrition ?? {};

  const visibleEvents = operation.events.filter(
    event =>
      showCancelled ||
      event.is_cancelled !== true
  );

  const visibleMovements = (
    detail?.movements ?? []
  ).filter(
    movement =>
      showCancelled ||
      movement.is_cancelled !== true
  );

  async function loadOperationDetail() {

    if (loadingRef.current) return;

    loadingRef.current = true;
    setLoading(true);
    setError("");

    try {
      const data = await getConsumptionOperation(
        operation.operation_id
      );

      if (!data || !Array.isArray(data.movements)) {
        throw new Error(
          "Formato dettaglio operazione non valido."
        );
      }

      setDetail(data);

    } catch (error) {

      setError(error.message);

    } finally {

      loadingRef.current = false;
      setLoading(false);
    }
  }

  return (
    <details className="consumption-operation-card">

      <summary className="operation-summary">

        <div className="operation-header">

          <h3>{operation.product}</h3>

          <span className={
            `operation-status ${display.status}`
          }>
            {statusLabels[display.status] ??
              display.status}
          </span>

        </div>

        <p>Consumo automatico FEFO</p>

        <div className="operation-quantity">

          <strong>
            {formatNumber(display.quantity_active)}
            {" "}{display.unit}
          </strong>

          <span>Quantità consumata attiva</span>

        </div>

        <p>
          Consumo originale:{" "}
          {formatNumber(display.quantity_consumed)}
          {" "}{display.unit}
        </p>

        <p>
          Lotti coinvolti: {display.batches_used}
        </p>

        <p>
          Data: {formatDateTime(display.consumed_at)}
        </p>

        {!detail && (
          <small>
            Riepilogo basato sugli eventi
            presenti nella cronologia.
          </small>
        )}

        <p>Visualizza dettaglio operazione</p>

      </summary>

      <div className="operation-content">

        <h4>Valori nutrizionali</h4>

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

        <p className="history-operation-id">
          ID operazione: {operation.operation_id}
        </p>

        <button
          type="button"
          onClick={loadOperationDetail}
          disabled={loading || cancelBusy}
        >
          {loading
            ? "Caricamento..."
            : detail
              ? "Aggiorna dettaglio"
              : "Carica dettaglio completo"}
        </button>

        {onCancelOperation && canCancelOperation && (
          <button
            type="button"
            className="history-cancel-button"
            disabled={cancelBusy || loading}
            onClick={() =>
              onCancelOperation(operation.operation_id)
            }
          >
            Annulla intera operazione FEFO
          </button>
        )}

        {error && (
          <p className="history-error" role="alert">
            {error}
          </p>
        )}

        {detail ? (
          <>

            <h4>Movimenti registrati da FastAPI</h4>

            {visibleMovements.map(movement => (
              <div
                className="operation-movement"
                key={movement.event_id}
              >

                <strong>
                  Lotto #{movement.batch_id}
                </strong>

                <span>
                  {formatNumber(movement.quantity)}
                  {" "}{movement.unit}
                </span>

                <span>
                  Evento #{movement.event_id}
                  {" — "}
                  {movement.is_cancelled === true
                    ? "Annullato"
                    : movement.is_cancelled === false
                      ? "Attivo"
                      : "Stato non disponibile"}
                </span>

                {onCancelEvent &&
                  movement.is_cancelled === false &&
                  getEventId(movement) != null && (

                    <button
                      type="button"
                      className="history-cancel-button"
                      disabled={cancelBusy || loading}
                      onClick={() =>
                        onCancelEvent({
                          ...movement,
                          operation_id: operation.operation_id
                        })
                      }
                    >
                      Annulla singolo evento FEFO
                    </button>
                )}
                
              </div>
            ))}

          </>
        ) : (
          <>

            <h4>Eventi presenti nella cronologia</h4>

            <div className="operation-events">
              {visibleEvents.map(event => (
                <ConsumptionHistoryCard
                  key={getEventId(event)}
                  event={event}
                  onCancelEvent={onCancelEvent}
                  cancelBusy={cancelBusy || loading}
                />
              ))}
            </div>

          </>
        )}

      </div>

    </details>
  );
}
