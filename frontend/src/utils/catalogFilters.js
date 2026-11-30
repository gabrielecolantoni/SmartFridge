export const NUTRIENTS = [
  ["kcal_100g", "Energia", "kcal"],
  ["protein_100g", "Proteine", "g"],
  ["carbs_100g", "Carboidrati", "g"],
  ["fat_100g", "Grassi", "g"]
];

export const DEFAULT_CATALOG_FILTERS = {
  search: "", barcode: "all", category: "", nutrition: "all", sort: "name_asc"
};

function normalize(value) {
  return String(value ?? "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("it").trim();
}

export function hasBarcode(product) {
  return typeof product.barcode === "string" && product.barcode.trim() !== "";
}

export function hasCompleteNutrition(product) {
  return NUTRIENTS.every(([key]) =>
    typeof product[key] === "number" && Number.isFinite(product[key]) && product[key] >= 0
  );
}

export function getCatalogStats(products) {
  const withBarcode = products.filter(hasBarcode).length;
  return {
    total: products.length,
    withBarcode,
    withoutBarcode: products.length - withBarcode,
    incomplete: products.filter(product => !hasCompleteNutrition(product)).length
  };
}

export function getCatalogCategories(products) {
  return [...new Set(products.map(product => product.category?.trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "it"));
}

export function filterCatalog(products, filters = DEFAULT_CATALOG_FILTERS) {
  const terms = normalize(filters.search).split(/\s+/).filter(Boolean);
  return products.filter(product => {
    const haystack = normalize([product.name, product.brand, product.category, product.barcode].join(" "));
    if (!terms.every(term => haystack.includes(term))) return false;
    if (filters.barcode === "yes" && !hasBarcode(product)) return false;
    if (filters.barcode === "no" && hasBarcode(product)) return false;
    if (filters.category && product.category?.trim() !== filters.category) return false;
    if (filters.nutrition === "complete" && !hasCompleteNutrition(product)) return false;
    if (filters.nutrition === "incomplete" && hasCompleteNutrition(product)) return false;
    return true;
  }).sort((a, b) => {
    if (filters.sort === "id_desc") return b.id - a.id;
    if (filters.sort === "id_asc") return a.id - b.id;
    const nameOrder = a.name.localeCompare(b.name, "it", { sensitivity: "base" });
    return (filters.sort === "name_desc" ? -nameOrder : nameOrder) || a.id - b.id;
  });
}
