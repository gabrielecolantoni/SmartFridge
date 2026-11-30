
import { useId, useState } from "react";
import {
  getDateRange
} from "../utils/consumptionFilters";

const periods = [
  { value: "all", label: "Tutti" },
  { value: "today", label: "Oggi" },
  { value: "yesterday", label: "Ieri" },
  { value: "last_7_days", label: "Ultimi 7 giorni" },
  { value: "last_30_days", label: "Ultimi 30 giorni" },
  { value: "custom", label: "Personalizzato" }
];

function formatDate(value) {
  if (!value) return "Nessun limite";

  return value.split("-").reverse().join("/");
}

export default function ConsumptionFilters({
  filters,
  onChange,
  onReset,
  filterError
}) {

  const dateRange = getDateRange(filters);
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const count = Number(filters.period !== "all") + Number(filters.type !== "all") + Number(filters.status !== "all") + Number(filters.sortBy !== "date_desc");

  return (
    <section className="consumption-filters">

      <h3>Ricerca e filtri</h3>

      <label>
        Cerca prodotto

        <input
          type="search"
          value={filters.search}
          placeholder="Nome del prodotto..."
          onChange={event =>
            onChange("search", event.target.value)
          }
        />
      </label>

      <button type="button" className="history-filter-toggle" aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded(value => !value)}>
        {expanded ? "Nascondi filtri" : "Mostra filtri"}{count ? ` (${count} attivi)` : ""}
      </button>
      <div id={panelId} className={"history-advanced-filters" + (expanded ? " is-expanded" : "")}>
      <div className="history-period-filter">

        <span>Periodo</span>

        <div className="history-period-buttons">

          {periods.map(period => (
            <button
              key={period.value}
              type="button"
              className={
                filters.period === period.value
                  ? "active"
                  : ""
              }
              aria-pressed={
                filters.period === period.value
              }
              onClick={() =>
                onChange("period", period.value)
              }
            >
              {period.label}
            </button>
          ))}

        </div>

      </div>

      {filters.period === "custom" && (

        <div className="history-date-range">

          <label>
            Data iniziale

            <input
              type="date"
              value={filters.startDate}
              onChange={event =>
                onChange(
                  "startDate",
                  event.target.value
                )
              }
            />
          </label>

          <label>
            Data finale

            <input
              type="date"
              value={filters.endDate}
              onChange={event =>
                onChange(
                  "endDate",
                  event.target.value
                )
              }
            />
          </label>

        </div>

      )}

      {filters.period !== "all" && !filterError && (
        <p className="history-selected-period">
          Periodo: {formatDate(dateRange.start)}
          {" — "}
          {formatDate(dateRange.end)}
        </p>
      )}

      <div className="history-filter-grid">

        <label>
          Tipo di consumo

          <select
            value={filters.type}
            onChange={event =>
              onChange("type", event.target.value)
            }
          >
            <option value="all">Tutti</option>
            <option value="manual">Manuale</option>
            <option value="fefo">FEFO</option>
          </select>

        </label>

        <label>
          Stato operazione

          <select
            value={filters.status}
            onChange={event =>
              onChange("status", event.target.value)
            }
          >
            <option value="all">Tutti</option>

            <option value="active">
              Attive
            </option>

            <option value="partially_cancelled">
              Parzialmente annullate
            </option>

            <option value="cancelled">
              Annullate
            </option>

            <option value="unknown">
              Stato non disponibile
            </option>
          </select>

        </label>

        <label>
          Ordinamento

          <select
            value={filters.sortBy}
            onChange={event =>
              onChange("sortBy", event.target.value)
            }
          >
            <option value="date_desc">
              Più recenti
            </option>

            <option value="date_asc">
              Meno recenti
            </option>
          </select>

        </label>

      </div>

      </div>
      {filterError && (
        <p className="history-error" role="alert">
          {filterError}
        </p>
      )}

      <button
        type="button"
        onClick={onReset}
      >
        Ripristina filtri
      </button>

    </section>
  );
}
