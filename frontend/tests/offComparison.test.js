import { test } from "node:test";
import assert from "node:assert/strict";
import { compareOffProduct, buildOffPatch, comparisonIsCurrent, isLookupBarcode } from "../src/utils/offComparison.js";

const local = {
  id: 1, barcode: "00123456", name: "Nome corretto a mano",
  brand: null, category: "Biscotti", nutrition_basis: "100g",
  kcal_100g: 400, protein_100g: null, carbs_100g: 60, fat_100g: 0
};
const remote = {
  barcode: local.barcode, name: "Nome OFF", brand: "Marca",
  category: "", nutrition_basis: "100g",
  kcal_100g: 450, protein_100g: 0, carbs_100g: null, fat_100g: 0
};
const compare = (changes = {}) => compareOffProduct(local, { ...remote, ...changes });
const row = (rows, key) => rows.find(item => item.key === key);

test("only explicitly selected, usable changes enter PATCH", () => {
  const rows = compare();
  assert.deepEqual(buildOffPatch(rows, [], true), {});
  assert.deepEqual(buildOffPatch(rows, ["brand", "category", "carbs_100g", "fat_100g", "barcode"], true), { brand: "Marca" });
  assert.deepEqual(buildOffPatch(rows, ["kcal_100g"], true), { kcal_100g: 450 });
  assert.equal(row(rows, "name").status, "different");
});

test("zero is a valid missing value, not equivalent to null", () => {
  const rows = compare();
  assert.equal(row(rows, "protein_100g").status, "missing");
  assert.equal(row(rows, "fat_100g").status, "same");
  assert.deepEqual(buildOffPatch(rows, ["protein_100g"], true), { protein_100g: 0 });
});

test("nutrients require confirmation even on matching bases", () => {
  const rows = compare();
  assert.deepEqual(buildOffPatch(rows, ["brand", "kcal_100g", "protein_100g"]), { brand: "Marca" });
});

test("mismatched or unknown bases block nutrients without blocking metadata", () => {
  for (const basis of ["100ml", null, undefined]) {
    const rows = compare({ nutrition_basis: basis });
    assert.equal(row(rows, "kcal_100g").status, "basis_mismatch");
    assert.deepEqual(buildOffPatch(rows, ["brand", "kcal_100g", "nutrition_basis"], true), { brand: "Marca" });
  }
});

test("invalid external values cannot overwrite local data", () => {
  const rows = compare({ name: "Prodotto senza nome", brand: "x".repeat(101),
    kcal_100g: Infinity, protein_100g: -1, carbs_100g: "60", image_url: "javascript:alert(1)" });
  for (const key of ["name", "brand", "kcal_100g", "protein_100g", "carbs_100g", "image_url"]) {
    assert.equal(row(rows, key).status, "unavailable");
  }
  assert.deepEqual(buildOffPatch(rows, rows.map(item => item.key), true), {});
});

test("barcode must match, keeping leading zeros", () => {
  assert.equal(isLookupBarcode("00123456"), true);
  assert.equal(isLookupBarcode(null), false);
  assert.equal(isLookupBarcode("123456789"), false);
  assert.throws(() => compare({ barcode: "12345678" }));
});

test("reject stale selected fields, product identity, barcode or basis", () => {
  const patch = { kcal_100g: 450 };
  assert.equal(comparisonIsCurrent(local, { ...local, name: "Another name" }, patch), true);
  for (const changed of [{ kcal_100g: 420 }, { id: 2 }, { barcode: null }, { nutrition_basis: "100ml" }]) {
    assert.equal(comparisonIsCurrent(local, { ...local, ...changed }, patch), false);
  }
  assert.equal(comparisonIsCurrent(local, null, patch), false);
});
