import { getLocalDate } from "./consumptionFilters.js";

export function groupHistoryByDay(items) {
  const groups = new Map();
  for (const item of items) {
    const date = getLocalDate(item.consumed_at);
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date).push(item);
  }
  return [...groups].map(([date, entries]) => ({ date, entries }));
}
