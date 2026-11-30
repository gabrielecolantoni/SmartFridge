
const formatter = new Intl.NumberFormat("it-IT", {
  maximumFractionDigits: 2
});

export function formatNutritionNumber(value) {
  if (
    value == null ||
    !Number.isFinite(Number(value))
  ) {
    return "N/D";
  }

  return formatter.format(Number(value));
}

export function formatNutritionDate(value) {
  if (!value) {
    return "Non disponibile";
  }

  return value.split("-").reverse().join("/");
}

export function countCalendarDays(
  startDate,
  endDate
) {
  if (!startDate || !endDate) {
    return 0;
  }

  const start = Date.parse(
    `${startDate}T00:00:00Z`
  );

  const end = Date.parse(
    `${endDate}T00:00:00Z`
  );

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end < start
  ) {
    return 0;
  }

  const millisecondsPerDay = 86400000;

  return Math.round(
    (end - start) / millisecondsPerDay
  ) + 1;
}

export function calculateDailyAverage(
  total,
  numberOfDays
) {
  if (
    total == null ||
    !Number.isFinite(Number(total)) ||
    numberOfDays <= 0
  ) {
    return null;
  }

  return Number(total) / numberOfDays;
}
