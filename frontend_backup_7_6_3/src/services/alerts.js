
import { apiRequest } from "./api";

export function getAlerts(options = {}) {
  return apiRequest("/alerts", {
    signal: options.signal
  });
}

export function markAlertAsRead(alertId) {
  return apiRequest(
    `/alerts/${encodeURIComponent(alertId)}/read`,
    {
      method: "POST"
    }
  );
}

export function refreshAlerts(days = 7) {
  const params = new URLSearchParams({
    days: String(days)
  });

  return apiRequest(
    `/alerts/refresh?${params.toString()}`,
    {
      method: "POST"
    }
  );
}
