
import { apiRequest } from "./api";

function getRecommendations(path, days, options) {

  const params = new URLSearchParams({
    days: String(days)
  });

  return apiRequest(
    `/recommendations/${path}?${params.toString()}`,
    {
      signal: options.signal
    }
  );
}

export function getPriorityRecommendations(
  days = 7,
  options = {}
) {
  return getRecommendations(
    "priority",
    days,
    options
  );
}

export function getProductRecommendations(
  days = 7,
  options = {}
) {
  return getRecommendations(
    "products",
    days,
    options
  );
}

export function getActionRecommendations(
  days = 7,
  options = {}
) {
  return getRecommendations(
    "actions",
    days,
    options
  );
}
