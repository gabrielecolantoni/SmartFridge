
import { apiRequest } from "./api";

export function getExpirySummary(
  days = 7,
  options = {}
) {
  const params = new URLSearchParams({
    days: String(days)
  });

  return apiRequest(
    `/expiry/summary?${params.toString()}`,
    {
      signal: options.signal
    }
  );
}
