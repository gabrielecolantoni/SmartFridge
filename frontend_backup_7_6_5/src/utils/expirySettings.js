
const STORAGE_KEY =
  "smartfridge_expiry_warning_days";

export const DEFAULT_WARNING_DAYS = 7;

export const WARNING_DAY_OPTIONS = [
  3,
  7,
  14,
  30
];

export function getWarningDays() {
  try {

    const storedValue = Number(
      localStorage.getItem(STORAGE_KEY)
    );

    if (WARNING_DAY_OPTIONS.includes(storedValue)) {
      return storedValue;
    }

  } catch (error) {

    console.debug(
      "Impossibile leggere la soglia scadenze:",
      error
    );

  }

  return DEFAULT_WARNING_DAYS;
}

export function saveWarningDays(days) {

  const value = Number(days);

  if (!WARNING_DAY_OPTIONS.includes(value)) {
    return;
  }

  try {

    localStorage.setItem(
      STORAGE_KEY,
      String(value)
    );

  } catch (error) {

    console.debug(
      "Impossibile salvare la soglia scadenze:",
      error
    );

  }
}
