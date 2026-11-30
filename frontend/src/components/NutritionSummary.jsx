
import { useEffect, useState } from "react";

import {
  getNutritionSummary
} from "../services/nutrition";

import {
  getDateRange,
  getLocalDate
} from "../utils/consumptionFilters";

import {
  formatNutritionNumber,
  formatNutritionDate,
  countCalendarDays,
  calculateDailyAverage, getMacroDistribution, buildDailySeries, getNutritionValue
} from "../utils/nutritionUtils";

const periods = [
  { value: "today", label: "Oggi" },
  { value: "yesterday", label: "Ieri" },
  { value: "last_7_days", label: "Ultimi 7 giorni" },
  { value: "last_30_days", label: "Ultimi 30 giorni" },
  { value: "custom", label: "Personalizzato" }
];

const nutrients = [
  { key: "kcal", label: "Calorie", unit: "kcal" },
  { key: "protein", label: "Proteine", unit: "g" },
  { key: "carbs", label: "Carboidrati", unit: "g" },
  { key: "fat", label: "Grassi", unit: "g" }
];

export default function NutritionSummary({
  refreshVersion = 0
}) {

  const [period, setPeriod] = useState("today");

  const [startDate, setStartDate] = useState(
    () => getLocalDate()
  );

  const [endDate, setEndDate] = useState(
    () => getLocalDate()
  );

  const [requestState, setRequestState] = useState({
    key: null,
    data: null,
    error: "",
    loading: true
  });

  const range = getDateRange({
    period,
    startDate,
    endDate
  });

  const start = range.start;
  const end = range.end;

  const numberOfDays = countCalendarDays(
    start,
    end
  );

  const validRange =
    Boolean(start && end) &&
    numberOfDays > 0;

  const requestKey =
    `${start}:${end}:${refreshVersion}`;

  // Evitiamo di mostrare i dati del periodo
  // precedente durante una nuova richiesta.
  const isCurrentRequest =
    requestState.key === requestKey;

  const summary = isCurrentRequest
    ? requestState.data
    : null;

  const loading =
    validRange &&
    (
      !isCurrentRequest ||
      requestState.loading
    );

  const error = isCurrentRequest
    ? requestState.error
    : "";

  useEffect(() => {

    if (!validRange) {
      return;
    }

    const controller = new AbortController();

    async function loadSummary() {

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

    loadSummary();

    return () => controller.abort();

  }, [start, end, validRange, requestKey]);

  const daily = [...(summary?.daily ?? [])]
    .sort((a, b) =>
      a.date.localeCompare(b.date)
    );

  const recordedDays = new Set(
    daily
      .filter(day => Number(day.events) > 0)
      .map(day => day.date)
  ).size;

  const macros = getMacroDistribution(summary?.totals);
  const showDistribution = macros.every(macro => macro.percentage !== null);
  const chartDays = summary && numberOfDays > 1 && numberOfDays <= 31 ? buildDailySeries(daily, start, end) : [];
  const maxEnergy = Math.max(1, ...chartDays.map(day => getNutritionValue(day.kcal) ?? 0));
  const [selectedDate, setSelectedDate] = useState(null);
  const selectedDay = chartDays.find(day => day.date === selectedDate) ?? chartDays.at(-1);

  return (
    <section className="nutrition-summary">

      <h2>Riepilogo nutrizionale</h2>

      <div className="nutrition-period-buttons">

        {periods.map(item => (
          <button
            key={item.value}
            type="button"
            className={
              period === item.value
                ? "active"
                : ""
            }
            aria-pressed={
              period === item.value
            }
            onClick={() =>
              setPeriod(item.value)
            }
          >
            {item.label}
          </button>
        ))}

      </div>

      {period === "custom" && (

        <div className="nutrition-date-range">

          <label>
            Data iniziale

            <input
              type="date"
              value={startDate}
              onChange={event =>
                setStartDate(event.target.value)
              }
            />
          </label>

          <label>
            Data finale

            <input
              type="date"
              value={endDate}
              onChange={event =>
                setEndDate(event.target.value)
              }
            />
          </label>

        </div>

      )}

      {!validRange && (
        <p className="history-error" role="alert">
          Seleziona un intervallo di date valido.
        </p>
      )}

      {validRange && (
        <p>
          Periodo:{" "}
          {formatNutritionDate(start)}
          {" — "}
          {formatNutritionDate(end)}
        </p>
      )}

      {loading && (
        <p>Caricamento riepilogo nutrizionale...</p>
      )}

      {validRange && error && (
        <p className="history-error" role="alert">
          {error}
        </p>
      )}

      {validRange &&
        summary &&
        !loading &&
        !error && (

        <>

          <details className="nutrition-statistics">
            <summary>Statistiche del periodo</summary>
          <div className="nutrition-overview">

            <div>
              <span>Giorni del periodo</span>
              <strong>{numberOfDays}</strong>
            </div>

            <div>
              <span>Giorni con consumi</span>
              <strong>{recordedDays}</strong>
            </div>

            <div>
              <span>Eventi attivi</span>
              <strong>
                {summary.events ?? "N/D"}
              </strong>
            </div>

          </div>

          </details>

          {summary.events === 0 && (
            <p>
              Nessun consumo attivo registrato
              nel periodo selezionato.
            </p>
          )}

          <h3>Totali del periodo</h3>
          <div className="nutrition-energy-hero">
            <div className="nutrition-energy-copy">
              <span>Energia registrata</span>
              <strong>{formatNutritionNumber(summary.totals.kcal)} kcal</strong>
              {numberOfDays > 1 && <small>Media giornaliera: {formatNutritionNumber(calculateDailyAverage(summary.totals.kcal, numberOfDays))} kcal</small>}
            </div>
            {showDistribution && <div className="nutrition-macro-donut" aria-hidden="true" style={{
              "--protein-end": macros[0].percentage + "%",
              "--carbs-end": macros[0].percentage + macros[1].percentage + "%"
            }}><span>Macro</span></div>}
          </div>
          <div className="nutrition-total-grid">

            {nutrients.filter(nutrient => nutrient.key !== "kcal").map(nutrient => {

              const total =
                summary.totals[nutrient.key];

              const average =
                calculateDailyAverage(
                  total,
                  numberOfDays
                );

              return (

                <div
                  key={nutrient.key}
                  className={
                    `nutrition-metric ${nutrient.key}`
                  }
                >

                  <span>{nutrient.label}</span>

                  <strong>
                    {formatNutritionNumber(total)}
                    {" "}{nutrient.unit}
                  </strong>

                  {showDistribution && <small>{formatNutritionNumber(macros.find(macro => macro.key === nutrient.key)?.percentage)}% dell'energia stimata dai macro</small>}
                  {numberOfDays > 1 && <small>
                    Media giornaliera registrata:
                    {" "}
                    {formatNutritionNumber(average)}
                    {" "}{nutrient.unit}
                  </small>}

                </div>

              );
            })}

          </div>

          <p className="nutrition-note">
            I valori rappresentano i consumi
            registrati in SmartFridge.
            Gli eventi annullati sono esclusi.
            Le informazioni nutrizionali mancanti
            possono rendere i totali incompleti.
          </p>

          {showDistribution && <p className="nutrition-note">Distribuzione energetica stimata dai macronutrienti (4-4-9), non un obiettivo calorico.</p>}

          {chartDays.length > 0 && (
            <section className="nutrition-trend">
              <h3>Andamento giornaliero</h3>
              <p className="nutrition-chart-selected" aria-live="polite">
                {formatNutritionDate(selectedDay?.date)}: {formatNutritionNumber(selectedDay?.kcal)} kcal
                {selectedDay?.hasData === false ? " · Nessun dato giornaliero" : ""}
              </p>
              <div className="nutrition-chart-scroll">
                <div className="nutrition-chart" style={{"--chart-days": chartDays.length}}>
                  {chartDays.map(day => {
                    const value = getNutritionValue(day.kcal);
                    return <button key={day.date} type="button" className={"nutrition-chart-day" + (day.date === selectedDay?.date ? " active" : "")}
                      aria-pressed={day.date === selectedDay?.date}
                      aria-label={formatNutritionDate(day.date) + ": " + formatNutritionNumber(value) + " kcal"}
                      onClick={() => setSelectedDate(day.date)}>
                      <span className="nutrition-chart-track"><span className={"nutrition-chart-bar" + (value === null ? " missing" : "")} style={{height: value === null ? "0%" : value / maxEnergy * 100 + "%"}}/></span>
                      <small>{day.date.slice(8)}/{day.date.slice(5,7)}</small>
                      {value === null && <small>N/D</small>}
                    </button>;
                  })}
                </div>
              </div>
              <p className="nutrition-note">Seleziona un giorno per leggere il valore. N/D indica un dato non disponibile.</p>
            </section>
          )}
          {numberOfDays > 31 && <p className="nutrition-note">Per visualizzare il grafico seleziona un periodo di massimo 31 giorni. Il dettaglio completo resta disponibile qui sotto.</p>}
          <details className="nutrition-daily-detail">
            <summary>Dettaglio giornaliero ({daily.length} giorni restituiti)</summary>

          {daily.length === 0 ? (

            <p>
              Nessun dato giornaliero disponibile.
            </p>

          ) : (

            <div className="nutrition-table-wrapper">

              <table className="nutrition-table">

                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Eventi</th>
                    <th>kcal</th>
                    <th>Proteine (g)</th>
                    <th>Carboidrati (g)</th>
                    <th>Grassi (g)</th>
                  </tr>
                </thead>

                <tbody>

                  {daily.map(day => (
                    <tr key={day.date}>

                      <td>
                        {formatNutritionDate(day.date)}
                      </td>

                      <td>
                        {day.events ?? "N/D"}
                      </td>

                      {nutrients.map(nutrient => (
                        <td key={nutrient.key}>
                          {formatNutritionNumber(
                            day[nutrient.key]
                          )}
                        </td>
                      ))}

                    </tr>
                  ))}

                </tbody>

              </table>

            </div>

          )}
          </details>

        </>
      )}

    </section>
  );
}
