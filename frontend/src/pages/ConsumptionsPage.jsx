
import { useEffect, useRef, useState } from "react";

import {
  getConsumptionHistory,
  cancelConsumption,
  cancelConsumptionOperation
} from "../services/consumptions";

import ConsumptionHistoryCard
  from "../components/ConsumptionHistoryCard";


import ConsumptionOperationCard
  from "../components/ConsumptionOperationCard";

import {
  groupConsumptions,
  getEventId
} from "../utils/consumptionGrouping";

import ConsumptionFilters
  from "../components/ConsumptionFilters";

import {
  DEFAULT_CONSUMPTION_FILTERS,
  filterConsumptionOperations,
  validateConsumptionFilters,
  sortConsumptions
} from "../utils/consumptionFilters";

import NutritionSummary
  from "../components/NutritionSummary";

import { groupHistoryByDay } from "../utils/historyPresentation";
import { formatNutritionDate } from "../utils/nutritionUtils";
import SfIcon from "../components/SfIcon";
import "./ConsumptionsPage.css";

function extractEvents(data) {
  if (Array.isArray(data)) {
    return data;
  }

  const candidates = [
    data?.history,
    data?.consumptions,
    data?.events,
    data?.items,
    data?.results
  ];

  const events = candidates.find(
    value => Array.isArray(value)
  );

  if (!events) {
    throw new Error(
      "Formato della risposta cronologia non riconosciuto."
    );
  }

  return events;
}

export default function ConsumptionsPage() {

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showCancelled, setShowCancelled] =
    useState(true);

  const [refreshVersion, setRefreshVersion] =
    useState(0);

  const [viewMode, setViewMode] =
    useState("operations");

  const [filters, setFilters] = useState({
    ...DEFAULT_CONSUMPTION_FILTERS
  });

  const [cancelling, setCancelling] = useState(false);

  const [cancellationMessage, setCancellationMessage] =
    useState("");

  const [cancellationError, setCancellationError] =
    useState("");

  const cancellationRef = useRef(false);

  useEffect(() => {

    const controller = new AbortController();

    async function loadHistory() {

      setLoading(true);
      setError("");

      try {

        const data = await getConsumptionHistory({
          signal: controller.signal
        });

        const history = extractEvents(data);

        if (!controller.signal.aborted) {
          setEvents(history);
        }

      } catch (error) {

        if (!controller.signal.aborted) {
          setError(error.message);
          setEvents([]);
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }

      }
    }

    loadHistory();

    return () => controller.abort();

  }, [refreshVersion]);

  function refreshHistory() {
    setRefreshVersion(previous => previous + 1);
  }

  async function executeCancellation(
    action,
    confirmationMessage,
    successMessage
  ) {
    if (cancellationRef.current || loading) {
      return;
    }

    const confirmed = window.confirm(
      confirmationMessage
    );

    if (!confirmed) {
      return;
    }

    cancellationRef.current = true;

    setCancelling(true);
    setCancellationMessage("");
    setCancellationError("");

    try {
      await action();

      setCancellationMessage(successMessage);

    } catch (error) {

      setCancellationError(
        `Annullamento non confermato: ${error.message}. ` +
        "Verifica lo stato aggiornato prima di riprovare."
      );

    } finally {

      // Recuperiamo sempre lo stato reale dal backend
      setLoading(true);
      refreshHistory();

      cancellationRef.current = false;
      setCancelling(false);
    }
  }

  function handleCancelEvent(event) {
    const eventId = getEventId(event);

    if (
      eventId == null ||
      event.is_cancelled !== false
    ) {
      return;
    }

    const isFefo = Boolean(event.operation_id);

    const confirmationMessage = isFefo
      ? `Vuoi annullare l'evento FEFO #${eventId}?\n\n` +
        "La quantità verrà ripristinata nel relativo lotto. " +
        "Gli altri eventi dell'operazione rimarranno invariati."
      : `Vuoi annullare il consumo #${eventId}?\n\n` +
        "La quantità verrà ripristinata nell'inventario.";

    return executeCancellation(
      () => cancelConsumption(eventId),
      confirmationMessage,
      `Consumo #${eventId} annullato correttamente. ` +
      "Inventario ripristinato."
    );
  }

  function handleCancelOperation(operationId) {
    if (!operationId) {
      return;
    }

    return executeCancellation(
      () => cancelConsumptionOperation(operationId),

      "Vuoi annullare l'intera operazione FEFO?\n\n" +
      "Verranno ripristinate le quantità di tutti " +
      "gli eventi ancora attivi, anche se non " +
      "visibili con i filtri attuali.",

      "Operazione FEFO annullata correttamente. " +
      "Inventario ripristinato."
    );
  }

  function handleFilterChange(field, value) {

    setFilters(previous => ({
      ...previous,
      [field]: value
    }));

    // Se cerchiamo le operazioni annullate,
    // dobbiamo renderle visibili.
    if (
      field === "status" &&
      value === "cancelled"
    ) {
      setShowCancelled(true);
    }
  }

  function handleShowCancelled(value) {

    setShowCancelled(value);

    // Evita filtri in conflitto tra loro.
    if (!value) {
      setFilters(previous => ({
        ...previous,
        status:
          previous.status === "cancelled"
            ? "all"
            : previous.status
      }));
    }
  }

  function resetFilters() {
    setFilters({
      ...DEFAULT_CONSUMPTION_FILTERS
    });

    setShowCancelled(true);
  }


  const activeEvents = events.filter(
    event => event.is_cancelled === false
  );

  const cancelledEvents = events.filter(
    event => event.is_cancelled === true
  );

  // Raggruppiamo sempre tutti gli eventi
  const operations = groupConsumptions(events);

  // Validazione dei filtri
  const filterError =
    validateConsumptionFilters(filters);

  // Applichiamo i filtri alle operazioni complete
  const visibleOperations =
    filterConsumptionOperations(
      operations,
      filters,
      showCancelled
    );

  // Recuperiamo gli eventi delle operazioni filtrate
  const visibleEvents = sortConsumptions(
    visibleOperations
      .flatMap(operation => operation.events)
      .filter(event =>
        showCancelled ||
        event.is_cancelled !== true
      ),
    filters.sortBy
  );

  const activeOperations = operations.filter(
    operation => operation.status === "active"
  );

  const partiallyCancelledOperations =
    operations.filter(
      operation =>
        operation.status === "partially_cancelled"
    );

  const cancelledOperations = operations.filter(
    operation => operation.status === "cancelled"
  );

  return (
    <section className="consumptions-page">

      <div className="consumptions-header">

        <div><h2>Consumi e nutrizione</h2><p>Consulta i consumi registrati e il loro apporto nutrizionale.</p></div>

        <button
          type="button"
          onClick={refreshHistory}
          disabled={loading || cancelling}
        >
          <SfIcon name="refresh" size={18}/> Aggiorna
        </button>

      </div>
    
      {cancelling && (
        <p role="status">
          Annullamento in corso...
        </p>
      )}

      {cancellationMessage && (
        <p
          className="history-success"
          role="status"
        >
          {cancellationMessage}
        </p>
      )}

      {cancellationError && (
        <p
          className="history-error"
          role="alert"
        >
          {cancellationError}
        </p>
      )}

      <NutritionSummary
        refreshVersion={refreshVersion}
      />

      {loading && (
        <p>Caricamento cronologia...</p>
      )}

      {error && (
        <p className="history-error" role="alert">
          Errore: {error}
        </p>
      )}

      {!loading && !error && (
        <>
          <h2 className="history-section-title">Cronologia consumi</h2>
          <details className="history-overview-panel">
            <summary>Statistiche della cronologia</summary>
          <div className="history-overview">

            <div>
              <span>Operazioni totali</span>
              <strong>{operations.length}</strong>
            </div>

            <div>
              <span>Operazioni attive</span>
              <strong>{activeOperations.length}</strong>
            </div>

            <div>
              <span>Parzialmente annullate</span>
              <strong>
                {partiallyCancelledOperations.length}
              </strong>
            </div>

            <div>
              <span>Operazioni annullate</span>
              <strong>{cancelledOperations.length}</strong>
            </div>

            <div>
              <span>Eventi attivi</span>
              <strong>{activeEvents.length}</strong>
            </div>

            <div>
              <span>Eventi annullati</span>
              <strong>{cancelledEvents.length}</strong>
            </div>

          </div>
          </details>

          <ConsumptionFilters
            filters={filters}
            onChange={handleFilterChange}
            onReset={resetFilters}
            filterError={filterError}
          />

          <div className="history-view-selector">

            <button
              type="button"
              className={
                viewMode === "operations" ? "active" : ""
              }
              aria-pressed={viewMode === "operations"}
              onClick={() => setViewMode("operations")}
            >
              Per operazione
            </button>

            <button
              type="button"
              className={
                viewMode === "events" ? "active" : ""
              }
              aria-pressed={viewMode === "events"}
              onClick={() => setViewMode("events")}
            >
              Per evento
            </button>

          </div>


          <label className="history-show-cancelled">

            <input
              type="checkbox"
              checked={showCancelled}
              onChange={event =>
                handleShowCancelled(event.target.checked)
              }
            />

            Mostra anche i consumi annullati

          </label>

          <p className="history-results" role="status">
            {viewMode === "operations"
              ? `Risultati: ${visibleOperations.length} di ${operations.length} operazioni`
              : `Risultati: ${visibleEvents.length} di ${events.length} eventi`}
          </p>

          {!filterError && (viewMode === "operations" ? visibleOperations.length : visibleEvents.length) === 0 && (
            <p className="history-empty">Nessun consumo corrispondente ai filtri selezionati.</p>
          )}

          {!filterError && groupHistoryByDay(viewMode === "operations" ? visibleOperations : visibleEvents).map(({date, entries}) => (
            <section className="history-day" key={date ?? "unknown"}>
              <h3>{date ? formatNutritionDate(date) : "Data non disponibile"}</h3>
              <div className={viewMode === "operations" ? "history-operation-grid" : "history-grid"}>
                {viewMode === "operations" ? entries.map(operation =>
                  operation.type === "fefo" ? (
                    <ConsumptionOperationCard key={`${operation.key}-${refreshVersion}`}
                      operation={operation} showCancelled={showCancelled}
                      onCancelEvent={handleCancelEvent} onCancelOperation={handleCancelOperation}
                      cancelBusy={cancelling} />
                  ) : (
                    <ConsumptionHistoryCard key={operation.key} event={operation.events[0]}
                      onCancelEvent={handleCancelEvent} cancelBusy={cancelling} />
                  )
                ) : entries.map(event => (
                  <ConsumptionHistoryCard key={getEventId(event)} event={event}
                    onCancelEvent={handleCancelEvent} cancelBusy={cancelling} />
                ))}
              </div>
            </section>
          ))}

        </>
      )}

    </section>
  );
}
