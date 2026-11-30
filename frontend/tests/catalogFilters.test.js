import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CATALOG_FILTERS, filterCatalog, getCatalogStats,
  getCatalogCategories, hasCompleteNutrition
} from "../src/utils/catalogFilters.js";

const products = [
  { id: 8, name: "Zucchine", category: "Verdura", brand: null, barcode: null,
    kcal_100g: 17, protein_100g: 1.2, carbs_100g: 3, fat_100g: 0 },
  { id: 2, name: "Caffè", category: "Bevande", brand: "Marca Uno", barcode: "00123456",
    kcal_100g: 2, protein_100g: null, carbs_100g: 0, fat_100g: 0 },
  { id: 5, name: "Mele", category: "Frutta", brand: null, barcode: null,
    kcal_100g: 52, protein_100g: 0.3, carbs_100g: 14, fat_100g: 0.2 }
];

const ids = result => result.map(item => item.id);
const search = changes => filterCatalog(products, { ...DEFAULT_CATALOG_FILTERS, ...changes });

test("search is accent insensitive, supports barcode and multiple terms", () => {
  assert.deepEqual(ids(search({ search: "CAFFE uno" })), [2]);
  assert.deepEqual(ids(search({ search: "00123456" })), [2]);
  assert.deepEqual(ids(search({ search: "  mele " })), [5]);
  assert.deepEqual(ids(search({ search: "inesistente" })), []);
});

test("barcode and category filters combine", () => {
  assert.deepEqual(ids(search({ barcode: "yes" })), [2]);
  assert.deepEqual(ids(search({ barcode: "no" })), [5, 8]);
  assert.deepEqual(ids(search({ barcode: "no", category: "Verdura" })), [8]);
  assert.deepEqual(ids(search({ barcode: "yes", category: "Verdura" })), []);
});

test("zero counts as available; null or invalid values are incomplete", () => {
  assert.equal(hasCompleteNutrition(products[0]), true);
  assert.equal(hasCompleteNutrition(products[1]), false);
  assert.equal(hasCompleteNutrition({ ...products[0], fat_100g: NaN }), false);
  assert.deepEqual(ids(search({ nutrition: "incomplete" })), [2]);
  assert.deepEqual(ids(search({ nutrition: "complete" })), [5, 8]);
});

test("statistics and categories represent the full catalog", () => {
  assert.deepEqual(getCatalogStats(products), { total: 3, withBarcode: 1, withoutBarcode: 2, incomplete: 1 });
  assert.deepEqual(getCatalogCategories(products), ["Bevande", "Frutta", "Verdura"]);
  assert.deepEqual(getCatalogStats([]), { total: 0, withBarcode: 0, withoutBarcode: 0, incomplete: 0 });
});

test("sorting is deterministic and does not mutate source", () => {
  assert.deepEqual(ids(search({ sort: "name_asc" })), [2, 5, 8]);
  assert.deepEqual(ids(search({ sort: "name_desc" })), [8, 5, 2]);
  assert.deepEqual(ids(search({ sort: "id_desc" })), [8, 5, 2]);
  assert.deepEqual(ids(search({ sort: "id_asc" })), [2, 5, 8]);
  assert.deepEqual(ids(products), [8, 2, 5]);
});
