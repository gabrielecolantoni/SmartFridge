
import { useEffect, useState } from "react";

import {
  getExpirySummary
} from "../../services/expiry";

import {
  WARNING_DAY_OPTIONS
} from "../../utils/expirySettings";

import {
  formatNutritionNumber
} from "../../utils/nutritionUtils";

import ExpiryBatchCard from "./ExpiryBatchCard";

const urgentStatuses = [
  "expired",
  "expiring_today",
  "expiring_soon"
];

const allStatuses = [
  ...urgentStatuses,
  "ok",
  "no_expiry"
];

function validateExpirySummary(data) {

  if (
    !data ||
    !data.counts ||
    !data.groups
  ) {
    throw new Error(
      "Formato del riepilogo scadenze non valido."
    );
  }

  for (const status of allStatuses) {

    if (!Array.isArray(data.groups[status])) {
      throw new Error(
        `Gruppo scadenze non valido: ${status}`
      );
    }

  }

  return data;
}

function sortExpiryBatches(batches) {

  return [...batches].sort((a, b) => {

    const dateA =
      a.expiry_date || "9999-12-31";

    const dateB =
      b.expiry_date || "9999-12-31";

    return (
      dateA.localeCompare(dateB) ||
      a.batch_id - b.batch_id
    );
  });
}

export default function ExpiryOverview({
  warningDays,
  onWarningDaysChange,
  refreshVersion = 0
}) {

  const [selectedStatus, setSelectedStatus] =
    useState("urgent");

  const [requestState, setRequestState] =
    useState({
      key: null,
      data: null,
      loading: true,
      error: ""
    });

  const requestKey =
    `${warningDays}:${refreshVersion}`;

  const isCurrentRequest =
    requestState.key === requestKey;

  const summary = isCurrentRequest
    ? requestState.data
    : null;

  const loading =
    !isCurrentRequest ||
    requestState.loading;

  const error = isCurrentRequest
    ? requestState.error
    : "";

  useEffect(() => {

    const controller = new AbortController();

    async function loadExpirySummary() {

      setRequestState({
        key: requestKey,
        data: null,
        loading: true,
        error: ""
      });

      try {

        const data = await getExpirySummary(
          warningDays,
          {
            signal: controller.signal
          }
        );

        const validatedData =
          validateExpirySummary(data);

        if (!controller.signal.aborted) {

          setRequestState({
            key: requestKey,
            data: validatedData,
            loading: false,
            error: ""
          });

        }

      } catch (error) {

        if (!controller.signal.aborted) {

          setRequestState({
            key: requestKey,
            data: null,
            loading: false,
            error: error.message
          });

        }

      }
    }

    loadExpirySummary();

    return () => controller.abort();

  }, [warningDays, requestKey]);

  const categories = [

    {
      key: "expired",
      label: "Scaduti"
    },

    {
      key: "expiring_today",
      label: "Scadono oggi"
    },

    {
      key: "expiring_soon",
      label: `Entro ${warningDays} giorni`
    },

    {
      key: "ok",
      label: "Scadenza regolare"
    },

    {
      key: "no_expiry",
      label: "Senza scadenza"
    }

  ];

  const selectedGroups =
    selectedStatus === "urgent"
      ? urgentStatuses
      : selectedStatus === "all"
        ? allStatuses
        : [selectedStatus];

  const visibleBatches = sortExpiryBatches(
    selectedGroups.flatMap(status =>
      (summary?.groups?.[status] ?? []).map(
        batch => ({
          ...batch,
          status
        })
      )
    )
  );

  const urgentCount = urgentStatuses.reduce(
    (total, status) =>
      total + (summary?.groups?.[status]?.length ?? 0),
    0
  );

  return (
    <section className="dashboard-section">

      <h2>Monitoraggio scadenze</h2>

      <div className="expiry-controls">

        <label>
          Soglia di preavviso

          <select
            value={warningDays}
            onChange={event =>
              onWarningDaysChange(
                Number(event.target.value)
              )
            }
          >

            {WARNING_DAY_OPTIONS.map(days => (
              <option key={days} value={days}>
                {days} giorni
              </option>
            ))}

          </select>

        </label>

      </div>

      {loading && (
        <p role="status">
          Caricamento scadenze...
        </p>
      )}

      {error && (
        <p className="dashboard-error" role="alert">
          Impossibile recuperare le scadenze:
          {" "}{error}
        </p>
      )}

      {!loading && !error && summary && (

        <>

          <div className="expiry-metric-grid">

            {categories.map(category => (

              <button
                type="button"
                key={category.key}
                className={
                  `expiry-metric ${category.key} ${
                    selectedStatus === category.key
                      ? "active"
                      : ""
                  }`
                }
                aria-pressed={
                  selectedStatus === category.key
                }
                onClick={() =>
                  setSelectedStatus(previous =>
                    previous === category.key
                      ? "urgent"
                      : category.key
                  )
                }
              >

                <span>{category.label}</span>

                <strong>
                  {formatNutritionNumber(
                    summary.counts[category.key]
                  )}
                </strong>

              </button>

            ))}

          </div>

          <p>
            Lotti da controllare:{" "}
            <strong>{urgentCount}</strong>
          </p>

          <p>
            Lotti complessivi:{" "}
            {summary.total_batches}
          </p>

          <div className="expiry-list-header">

            <h3>Dettaglio scadenze</h3>

            <select
              aria-label="Filtra stato scadenza"
              value={selectedStatus}
              onChange={event =>
                setSelectedStatus(event.target.value)
              }
            >

              <option value="urgent">
                Da controllare
              </option>

              <option value="all">
                Tutti i lotti
              </option>

              {categories.map(category => (
                <option
                  key={category.key}
                  value={category.key}
                >
                  {category.label}
                </option>
              ))}

            </select>

          </div>

          <p>
            Lotti visualizzati: {visibleBatches.length}
          </p>

          {visibleBatches.length === 0 && (

            <p className="expiry-empty">

              {selectedStatus === "urgent"
                ? "Nessun lotto da controllare."
                : "Nessun lotto in questa categoria."}

            </p>

          )}

          <div className="expiry-batch-grid">

            {visibleBatches.map(batch => (

              <ExpiryBatchCard
                key={batch.batch_id}
                batch={batch}
              />

            ))}

          </div>

        </>

      )}

    </section>
  );
}
