
import { apiRequest } from "./api";

export function lookupBarcode(barcode) {
  const code = String(barcode).trim();

  if (!code) {
    throw new Error("Inserisci un codice a barre.");
  }

  return apiRequest(
    `/barcode/${encodeURIComponent(code)}`
  );
}
