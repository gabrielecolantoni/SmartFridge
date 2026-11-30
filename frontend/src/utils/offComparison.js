import { NUTRIENTS } from "./catalogFilters.js";

const TEXT_FIELDS = [
  ["name", "Nome", 200],
  ["brand", "Marca", 100],
  ["category", "Categoria", 100],
  ["package_quantity", "Confezione", 100],
  ["image_url", "URL immagine", 1000]
];
const nutrientKeys = new Set(NUTRIENTS.map(([key]) => key));

export function isLookupBarcode(value) {
  return typeof value === "string" && /^(?:[0-9]{8}|[0-9]{12,14})$/.test(value);
}

function textValue(value, max, key) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  if (key === "name" && trimmed === "Prodotto senza nome") return null;
  if (key === "image_url") {
    try {
      const url = new URL(trimmed);
      if (url.protocol !== "https:" || url.username || url.password) return null;
    } catch { return null; }
  }
  return trimmed;
}

function numericValue(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

export function sameNutritionBasis(local, remote) {
  return ["100g", "100ml"].includes(local.nutrition_basis) &&
    local.nutrition_basis === remote.nutrition_basis;
}

export function compareOffProduct(local, remote) {
  if (!isLookupBarcode(local?.barcode) || remote?.barcode !== local.barcode) {
    throw new Error("Il barcode dei dati esterni non corrisponde al prodotto locale.");
  }
  const compatible = sameNutritionBasis(local, remote);
  const fields = [
    ...TEXT_FIELDS.map(([key, label, max]) => ({ key, label, unit: "", value: textValue(remote[key], max, key) })),
    ...NUTRIENTS.map(([key, label, unit]) => ({ key, label, unit, value: numericValue(remote[key]) }))
  ];
  return fields.map(({ key, label, unit, value }) => {
    const current = local[key] ?? null;
    const nutrient = nutrientKeys.has(key);
    const missing = current == null || (!nutrient && typeof current === "string" && !current.trim());
    const status = value === null ? "unavailable"
      : nutrient && !compatible ? "basis_mismatch"
      : current === value ? "same"
      : missing ? "missing" : "different";
    return { key, label, unit, current, value, nutrient, status,
      selectable: status === "missing" || status === "different" };
  });
}

export function buildOffPatch(rows, selected, nutritionConfirmed = false) {
  const keys = new Set(selected);
  return Object.fromEntries(rows.filter(row =>
    row.selectable && keys.has(row.key) && (!row.nutrient || nutritionConfirmed)
  ).map(row => [row.key, row.value]));
}

export function comparisonIsCurrent(snapshot, latest, patch) {
  if (snapshot.id !== latest?.id || snapshot.barcode !== latest.barcode ||
      snapshot.nutrition_basis !== latest.nutrition_basis) return false;
  return Object.keys(patch).every(key => (snapshot[key] ?? null) === (latest[key] ?? null));
}
