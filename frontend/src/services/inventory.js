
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

export function updateInventoryBatch(batchId, payload) {
  return apiRequest(
    `/inventory/${encodeURIComponent(batchId)}`,
    {
      method: "PATCH",
      body: payload
    }
  );
}

export function discardInventoryBatch(batchId, expectedQuantity, reason) {
  return apiRequest("/inventory/" + encodeURIComponent(batchId) + "/discard", {
    method: "POST",
    body: { expected_quantity: expectedQuantity, reason }
  });
}
