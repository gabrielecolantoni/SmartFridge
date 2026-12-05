import { apiRequest } from "./api.js";

const path = (id, unit) => "/shopping/targets/" + encodeURIComponent(id) + "/" + encodeURIComponent(unit);
export const getShoppingItems = options => apiRequest("/shopping/items", options);
export const getStockTargets = options => apiRequest("/shopping/targets", options);
export const addShoppingItem = body => apiRequest("/shopping/items", { method:"POST", body });
export const updateShoppingItem = (id, body) => apiRequest("/shopping/items/" + id, { method:"PATCH", body });
export const deleteShoppingItem = id => apiRequest("/shopping/items/" + id, { method:"DELETE" });
export const clearPurchased = () => apiRequest("/shopping/purchased", { method:"DELETE" });
export const setStockTarget = (id, unit, quantity) => apiRequest(path(id, unit), { method:"PUT", body:{ target_quantity:quantity } });
export const deleteStockTarget = (id, unit) => apiRequest(path(id, unit), { method:"DELETE" });
export const acceptRecommendation = row => apiRequest("/shopping/recommendations/" + row.product_id + "/" + encodeURIComponent(row.unit) + "/accept", { method:"POST", body:{ target_quantity:row.suggested_quantity } });
