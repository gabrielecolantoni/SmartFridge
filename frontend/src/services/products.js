import { apiRequest } from "./api";

export function lookupOpenFoodFacts(barcode, options = {}) {
  return apiRequest(
    "/products/barcode/" + encodeURIComponent(barcode),
    { signal: options.signal }
  );
}

export function createProduct(product) {
  return apiRequest("/products", {
    method: "POST",
    body: product
  });
}

export function isOffNotFound(error) {
  return error?.status === 404 &&
    /^Prodotto non trovato su Open Food Facts\.?$/i.test(error.message ?? "");
}

export function getProducts(options = {}) {
  return apiRequest("/products", { signal: options.signal });
}
