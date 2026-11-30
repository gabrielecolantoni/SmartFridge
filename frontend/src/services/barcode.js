
import { apiRequest } from "./api";

export function lookupBarcode(barcode) {

  const code = String(barcode).trim();

  if (!code) {
    throw new Error(
      "Inserisci un codice a barre."
    );
  }

  return apiRequest(
    `/barcode/${encodeURIComponent(code)}`
  );
}

export function isUnknownBarcode(error) {

  if (error?.status !== 404) {
    return false;
  }

  const detail =
    error?.details?.detail ??
    error?.message ??
    "";

  if (typeof detail !== "string") {
    return false;
  }

  return detail.toLowerCase().includes(
    "prodotto non presente nel catalogo"
  );
}
