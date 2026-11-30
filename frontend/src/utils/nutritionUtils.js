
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


export function getNutritionValue(value) {

  if (
    value == null ||
    value === "" ||
    !Number.isFinite(Number(value)) ||
    Number(value) < 0
  ) {
    return null;
  }

  return Number(value);
}

export function getMacroDistribution(nutrition) {

  const protein = getNutritionValue(
    nutrition?.protein
  );

  const carbs = getNutritionValue(
    nutrition?.carbs
  );

  const fat = getNutritionValue(
    nutrition?.fat
  );

  const complete =
    protein !== null &&
    carbs !== null &&
    fat !== null;

  const totalEnergy = complete
    ? protein * 4 + carbs * 4 + fat * 9
    : null;

  const macros = [
    {
      key: "protein",
      label: "Proteine",
      grams: protein,
      energy: protein === null
        ? null
        : protein * 4
    },
    {
      key: "carbs",
      label: "Carboidrati",
      grams: carbs,
      energy: carbs === null
        ? null
        : carbs * 4
    },
    {
      key: "fat",
      label: "Grassi",
      grams: fat,
      energy: fat === null
        ? null
        : fat * 9
    }
  ];

  return macros.map(macro => ({
    ...macro,

    percentage:
      totalEnergy !== null && totalEnergy > 0
        ? macro.energy / totalEnergy * 100
        : null
  }));
}

export function buildDailySeries(
  daily,
  startDate,
  endDate
) {

  const days = countCalendarDays(
    startDate,
    endDate
  );

  const dailyMap = new Map(
    daily.map(item => [item.date, item])
  );

  return Array.from(
    { length: days },
    (_, index) => {

      const date = new Date(
        `${startDate}T00:00:00Z`
      );

      date.setUTCDate(
        date.getUTCDate() + index
      );

      const dateString =
        date.toISOString().slice(0, 10);

      const recorded = dailyMap.get(dateString);

      return {
        date: dateString,
        events: recorded?.events ?? null,
        kcal: recorded?.kcal ?? null,
        protein: recorded?.protein ?? null,
        carbs: recorded?.carbs ?? null,
        fat: recorded?.fat ?? null,
        hasData: Boolean(recorded)
      };
    }
  );
}
