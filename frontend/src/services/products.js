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

export function getProduct(productId, options = {}) {
  return apiRequest("/products/" + encodeURIComponent(productId), {
    signal: options.signal
  });
}

export function updateProduct(productId, changes) {
  return apiRequest("/products/" + encodeURIComponent(productId), {
    method: "PATCH",
    body: changes
  });
}
