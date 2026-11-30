export function categoryKey(value) {
  return String(value ?? "").trim().toLowerCase();
}
export function findCategoryDays(categories, category) {
  const key = categoryKey(category);
  if (!key) return null;
  const days = categories.find(item => categoryKey(item.name) === key)?.default_expiry_days;
  return Number.isInteger(days) && days >= 1 && days <= 3650 ? days : null;
}
export function suggestedExpiry(purchaseDate, days) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate) || !Number.isInteger(days) || days < 1 || days > 3650) return "";
  const date = new Date(purchaseDate + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== purchaseDate) return "";
  date.setUTCDate(date.getUTCDate() + days);
  const result = date.toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(result) ? result : "";
}
