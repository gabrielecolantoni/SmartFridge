
import { useEffect, useState } from "react";

import { Link } from "react-router";

import {
  getNutritionSummary
} from "../../services/nutrition";

import {
  getDateRange
} from "../../utils/consumptionFilters";

import {
  formatNutritionNumber,
  formatNutritionDate,
  calculateDailyAverage,
  getNutritionValue,
  getMacroDistribution,
  buildDailySeries
} from "../../utils/nutritionUtils";

const weekdayFormatter = new Intl.DateTimeFormat(
  "it-IT",
  {
    weekday: "short",
    timeZone: "UTC"
  }
);

function formatWeekday(date) {
  return weekdayFormatter.format(
    new Date(`${date}T00:00:00Z`)
  );
}

export default function DailyNutrition({
  refreshVersion = 0
}) {

  const [selectedDate, setSelectedDate] =
    useState(null);

  const [requestState, setRequestState] =
    useState({
      key: null,
      data: null,
      error: "",
      loading: true
    });

  const { start, end } = getDateRange({
    period: "last_7_days"
  });

  const requestKey =
    `${start}:${end}:${refreshVersion}`;

  const current =
    requestState.key === requestKey;

  const summary = current
    ? requestState.data
    : null;

  const loading =
    !current || requestState.loading;

  const error = current
    ? requestState.error
    : "";

  useEffect(() => {

    const controller = new AbortController();

    async function loadNutrition() {

      setRequestState({
        key: requestKey,
        data: null,
        error: "",
        loading: true
      });

      try {

        const data = await getNutritionSummary(
          start,
          end,
          {
            signal: controller.signal
          }
        );

        if (
          !data ||
          !data.totals ||
          typeof data.totals !== "object" ||
          !Array.isArray(data.daily)
        ) {
          throw new Error(
            "Formato del riepilogo nutrizionale non valido."
          );
        }

        if (!controller.signal.aborted) {

          setRequestState({
            key: requestKey,
            data,
            error: "",
            loading: false
          });

        }

      } catch (error) {

        if (!controller.signal.aborted) {

          setRequestState({
            key: requestKey,
            data: null,
            error: error.message,
            loading: false
          });

        }

      }
    }

    loadNutrition();

    return () => controller.abort();

  }, [start, end, requestKey]);

  const daily = buildDailySeries(
    summary?.daily ?? [],
    start,
    end
  );

  const selected =
    daily.find(day => day.date === selectedDate) ??
    daily.find(day => day.date === end);

  const isToday = selected?.date === end;

  const macros = getMacroDistribution(selected);

  const showDistribution = macros.every(
    macro => macro.percentage !== null
  );

  const maxKcal = Math.max(
    1,
    ...daily.map(
      day => getNutritionValue(day.kcal) ?? 0
    )
  );

  const recordedDays = daily.filter(
    day => Number(day.events) > 0
  ).length;

  const weeklyAverage = calculateDailyAverage(
    summary?.totals?.kcal,
    daily.length
  );

  return (
    <section className="dashboard-section daily-nutrition">

      <h2>Riepilogo nutrizionale</h2>

      {loading && (
        <p role="status">
          Caricamento dati nutrizionali...
        </p>
      )}

      {error && (
        <p className="dashboard-error" role="alert">
          Impossibile recuperare i dati nutrizionali:
          {" "}{error}
        </p>
      )}

      {!loading && !error && summary && (

        <>

          <h3>
            {isToday
              ? "Nutrizione di oggi"
              : `Nutrizione del ${formatNutritionDate(
                  selected?.date
                )}`}
          </h3>

          {!isToday && (
            <button
              type="button"
              onClick={() => setSelectedDate(end)}
            >
              Torna a oggi
            </button>
          )}

          {!selected?.hasData && (
            <p>
              Nessun dato giornaliero restituito
              per questa data.
            </p>
          )}

          {selected?.hasData &&
            selected.events === 0 && (
              <p>
                Nessun consumo attivo registrato.
              </p>
          )}

          <div className="daily-energy">

            <span>Energia registrata</span>

            <strong>
              {formatNutritionNumber(selected?.kcal)}
              {" "}kcal
            </strong>

          </div>

          <div className="daily-macro-grid">

            {macros.map(macro => (

              <div
                className={
                  `daily-macro ${macro.key}`
                }
                key={macro.key}
              >

                <span>{macro.label}</span>

                <strong>
                  {formatNutritionNumber(macro.grams)}
                  {" "}g
                </strong>

                <small>
                  {macro.percentage !== null
                    ? `${formatNutritionNumber(
                        macro.percentage
                      )}% dell'energia dei macro`
                    : "Percentuale non disponibile"}
                </small>

              </div>

            ))}

          </div>

          {showDistribution && (

            <>

              <h4>Distribuzione energetica stimata</h4>

              <div
                className="daily-macro-distribution"
                aria-hidden="true"
              >

                {macros.map(macro => (

                  <div
                    key={macro.key}
                    className={
                      `macro-segment ${macro.key}`
                    }
                    style={{
                      width: `${macro.percentage}%`
                    }}
                  />

                ))}

              </div>

              <small>
                Stima basata sui fattori 4-4-9.
              </small>

            </>

          )}

          <h3>Andamento ultimi 7 giorni</h3>

          <p>
            Seleziona una barra per visualizzare
            il riepilogo della giornata.
          </p>

          <div className="daily-nutrition-chart">

            {daily.map(day => {

              const kcal = getNutritionValue(
                day.kcal
              );

              const percentage = kcal === null
                ? 0
                : kcal / maxKcal * 100;

              return (

                <button
                  type="button"
                  key={day.date}
                  className={
                    `daily-chart-column ${
                      selected?.date === day.date
                        ? "active"
                        : ""
                    }`
                  }
                  aria-pressed={
                    selected?.date === day.date
                  }
                  aria-label={
                    `${formatNutritionDate(day.date)}, ${
                      kcal === null
                        ? "dati non disponibili"
                        : `${kcal} chilocalorie`
                    }`
                  }
                  onClick={() =>
                    setSelectedDate(day.date)
                  }
                >

                  <span className="daily-chart-value">
                    {formatNutritionNumber(kcal)}
                  </span>

                  <span className="daily-chart-track">

                    <span
                      className="daily-chart-bar"
                      style={{
                        height: `${percentage}%`
                      }}
                    />

                  </span>

                  <span>
                    {formatWeekday(day.date)}
                  </span>

                  <small>
                    {day.date.slice(8, 10)}
                    {"/"}
                    {day.date.slice(5, 7)}
                  </small>

                </button>

              );
            })}

          </div>

          <div className="dashboard-metric-grid">

            <div className="dashboard-metric">

              <span>Calorie negli ultimi 7 giorni</span>

              <strong>
                {formatNutritionNumber(
                  summary.totals.kcal
                )}
                {" "}kcal
              </strong>

            </div>

            <div className="dashboard-metric">

              <span>Media giornaliera registrata</span>

              <strong>
                {formatNutritionNumber(
                  weeklyAverage
                )}
                {" "}kcal
              </strong>

            </div>

            <div className="dashboard-metric">

              <span>Giorni con consumi registrati</span>

              <strong>{recordedDays} / 7</strong>

            </div>

          </div>

          <p className="daily-nutrition-note">
            I valori si riferiscono esclusivamente
            ai consumi registrati. Gli eventi annullati
            sono esclusi dal backend.
            N/D indica un dato non disponibile.
          </p>

        </>

      )}

      <Link
        to="/consumptions"
        className="expiry-inventory-link"
      >
        Apri riepilogo nutrizionale completo
      </Link>

    </section>
  );
}
