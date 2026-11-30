
export default function InventoryFilters({
  filters,
  onChange,
  onReset
}) {

  function updateFilter(field, value) {
    onChange(previous => ({
      ...previous,
      [field]: value
    }));
  }

  return (
    <div className="inventory-filters">

      <label>
        Cerca prodotto
        <input
          type="search"
          placeholder="Nome o barcode..."
          value={filters.search}
          onChange={event =>
            updateFilter("search", event.target.value)
          }
        />
      </label>

      <label>
        Posizione
        <select
          value={filters.location}
          onChange={event =>
            updateFilter("location", event.target.value)
          }
        >
          <option value="all">Tutte le posizioni</option>
          <option value="Frigo">Frigo</option>
          <option value="Dispensa">Dispensa</option>
        </select>
      </label>

      <label>
        Scadenza
        <select
          value={filters.expiryStatus}
          onChange={event =>
            updateFilter("expiryStatus", event.target.value)
          }
        >
          <option value="all">Tutte le scadenze</option>
          <option value="expired">Scaduti</option>
          <option value="expiring_today">Scadono oggi</option>
          <option value="expiring_soon">Entro 7 giorni</option>
          <option value="ok">Oltre 7 giorni</option>
          <option value="no_expiry">Senza scadenza</option>
        </select>
      </label>

      <label>
        Ordina per
        <select
          value={filters.sortBy}
          onChange={event =>
            updateFilter("sortBy", event.target.value)
          }
        >
          <option value="expiry_asc">
            Scadenza più vicina
          </option>

          <option value="expiry_desc">
            Scadenza più lontana
          </option>

          <option value="name_asc">Nome A-Z</option>
          <option value="name_desc">Nome Z-A</option>

          <option value="quantity_asc">
            Quantità crescente per unità
          </option>

          <option value="quantity_desc">
            Quantità decrescente per unità
          </option>
        </select>
      </label>

      <button
        type="button"
        onClick={onReset}
      >
        Ripristina filtri
      </button>

    </div>
  );
}
