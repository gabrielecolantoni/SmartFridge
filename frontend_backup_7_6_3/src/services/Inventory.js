
import { apiRequest } from "./api";

export function getInventory(options = {}) {
  return apiRequest("/inventory", {
    signal: options.signal
  });
}

export function createInventoryBatch(payload) {
  return apiRequest("/inventory", {
    method: "POST",
    body: payload
  });
}
