
export const DEFAULT_CONSUMPTION_FILTERS = {
  search: "",
  period: "all",
  startDate: "",
  endDate: "",
  type: "all",
  status: "all",
  sortBy: "date_desc"
};

const dateFormatter = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

export function getLocalDate(value = new Date()) {
  if (value == null || value === "") {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const parts = dateFormatter.formatToParts(date);

  const year = parts.find(
    part => part.type === "year"
  ).value;

  const month = parts.find(
    part => part.type === "month"
  ).value;

  const day = parts.find(
    part => part.type === "day"
  ).value;

  return `${year}-${month}-${day}`;
}

function shiftDate(dateString, days) {
  const date = new Date(
    `${dateString}T00:00:00Z`
  );

  date.setUTCDate(
    date.getUTCDate() + days
  );

  return date.toISOString().slice(0, 10);
}

export function getDateRange(
  filters,
  now = new Date()
) {
  const today = getLocalDate(now);

  switch (filters.period) {

    case "today":
      return {
        start: today,
        end: today
      };

    case "yesterday": {
      const yesterday = shiftDate(today, -1);

      return {
        start: yesterday,
        end: yesterday
      };
    }

    case "last_7_days":
      return {
        start: shiftDate(today, -6),
        end: today
      };

    case "last_30_days":
      return {
        start: shiftDate(today, -29),
        end: today
      };

    case "custom":
      return {
        start: filters.startDate || null,
        end: filters.endDate || null
      };

    case "all":
    default:
      return {
        start: null,
        end: null
      };
  }
}

export function validateConsumptionFilters(filters) {
  const { start, end } = getDateRange(filters);

  if (start && end && start > end) {
    return (
      "La data iniziale non può essere " +
      "successiva alla data finale."
    );
  }

  return "";
}

export function filterConsumptionOperations(
  operations,
  filters = DEFAULT_CONSUMPTION_FILTERS,
  showCancelled = true
) {
  const query = filters.search
    .trim()
    .toLowerCase();

  const { start, end } = getDateRange(filters);

  if (start && end && start > end) {
    return [];
  }

  const filtered = operations.filter(operation => {

    // Visibilità delle operazioni annullate
    if (
      !showCancelled &&
      operation.status === "cancelled"
    ) {
      return false;
    }

    // Ricerca per nome
    const product = String(
      operation.product ?? ""
    ).toLowerCase();

    if (query && !product.includes(query)) {
      return false;
    }

    // Tipo di consumo
    if (
      filters.type !== "all" &&
      operation.type !== filters.type
    ) {
      return false;
    }

    // Stato operazione
    if (
      filters.status !== "all" &&
      operation.status !== filters.status
    ) {
      return false;
    }

    // Intervallo temporale
    if (start || end) {

      const operationDate = getLocalDate(
        operation.consumed_at
      );

      if (!operationDate) {
        return false;
      }

      if (start && operationDate < start) {
        return false;
      }

      if (end && operationDate > end) {
        return false;
      }
    }

    return true;
  });

  return sortConsumptions(
    filtered,
    filters.sortBy
  );
}

export function sortConsumptions(
  items,
  sortBy = "date_desc"
) {
  return [...items].sort((a, b) => {

    const dateA = new Date(
      a.consumed_at
    ).getTime();

    const dateB = new Date(
      b.consumed_at
    ).getTime();

    const validA =
      a.consumed_at != null &&
      Number.isFinite(dateA);

    const validB =
      b.consumed_at != null &&
      Number.isFinite(dateB);

    // Le date mancanti rimangono in fondo
    if (!validA && !validB) return 0;
    if (!validA) return 1;
    if (!validB) return -1;

    return sortBy === "date_asc"
      ? dateA - dateB
      : dateB - dateA;
  });
}
