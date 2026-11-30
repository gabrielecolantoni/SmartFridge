
import { apiRequest } from "./api";

export function getNutritionSummary(
  startDate,
  endDate,
  options = {}
) {
  const params = new URLSearchParams();

  if (startDate) {
    params.set("start_date", startDate);
  }

  if (endDate) {
    params.set("end_date", endDate);
  }

  const query = params.toString();

  const path = query
    ? `/nutrition/summary?${query}`
    : "/nutrition/summary";

  return apiRequest(path, {
    signal: options.signal
  });
}
