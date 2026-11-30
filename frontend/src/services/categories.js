import { apiRequest } from "./api";
export function getCategories(options = {}) {
  return apiRequest("/categories", { signal: options.signal });
}
export function saveCategory(name, days) {
  return apiRequest("/categories", { method: "PUT", body: { name, default_expiry_days: days } });
}
