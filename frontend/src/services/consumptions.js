
import { apiRequest } from "./api";

export function createConsumption(payload) {
  return apiRequest("/consumption", {
    method: "POST",
    body: payload
  });
}

export function createFefoConsumption(payload) {
  return apiRequest("/consumption/fefo", {
    method: "POST",
    body: payload
  });
}

export function getConsumptionHistory(options = {}) {
  return apiRequest("/history", {
    signal: options.signal
  });
}

export function getConsumptionOperation(
  operationId,
  options = {}
) {
  return apiRequest(
    `/consumption/operation/${encodeURIComponent(operationId)}`,
    {
      signal: options.signal
    }
  );
}


export function cancelConsumption(consumptionId) {
  return apiRequest(
    `/consumption/${encodeURIComponent(consumptionId)}/cancel`,
    {
      method: "POST"
    }
  );
}

export function cancelConsumptionOperation(operationId) {
  return apiRequest(
    `/consumed/operation/${encodeURIComponent(operationId)}/cancel`,
    {
      method: "POST"
    }
  );
}
