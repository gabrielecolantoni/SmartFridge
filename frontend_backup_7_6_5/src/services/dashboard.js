
import { apiRequest } from "./api";

export function getInventoryDashboard(
  days = 7,
  options = {}
) {
  const params = new URLSearchParams({
    days: String(days)
  });

  return apiRequest(
    `/dashboard/inventory?${params.toString()}`,
    {
      signal: options.signal
    }
  );
}
