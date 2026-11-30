import { useEffect, useRef, useState } from "react";
import { getProduct, lookupOpenFoodFacts, isOffNotFound, updateProduct } from "../services/products";
import { compareOffProduct, buildOffPatch, comparisonIsCurrent, isLookupBarcode, sameNutritionBasis } from "../utils/offComparison";
import { formatNutritionNumber } from "../utils/nutritionUtils";

const statuses = {
  same: "Invariato",
  unavailable: "Non disponibile o non valido",
  basis_mismatch: "Base nutrizionale diversa",
  missing: "Dato locale mancante",
  different: "Dato differente"
};

function displayValue(value, unit) {
  if (value == null || value === "") return "N/D";
  if (typeof value === "number") return formatNutritionNumber(value) + (unit ? " " + unit : "");
  return String(value);
}

export default function OffRefreshPanel({ productId, onSaved, onCancel, onBusyChange }) {
  const [comparison, setComparison] = useState(null);
  const [selected, setSelected] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [needsReload, setNeedsReload] = useState(false);
  const [version, setVersion] = useState(0);
  const saveRef = useRef(false);

  function reload() {
    if (saveRef.current || loading) return;
    setComparison(null);
    setShowAll(false);
    setSelected([]);
    setConfirmed(false);
    setError("");
    setNeedsReload(false);
    setLoading(true);
    setVersion(previous => previous + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const local = await getProduct(productId, { signal: controller.signal });
        if (local?.id !== productId || !isLookupBarcode(local.barcode)) {
          throw new Error("Il prodotto non ha un barcode valido. Correggilo nel catalogo.");
        }
        if (controller.signal.aborted) return;
        const remote = await lookupOpenFoodFacts(local.barcode, { signal: controller.signal });
        const rows = compareOffProduct(local, remote);
        if (!controller.signal.aborted) setComparison({ local, remote, rows });
      } catch (err) {
        if (!controller.signal.aborted) setError(isOffNotFound(err)
          ? "Prodotto non trovato su Open Food Facts. I dati locali restano invariati."
          : "Confronto non riuscito: " + (err.message || "Errore sconosciuto"));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [productId, version]);

  const rows = comparison?.rows ?? [];
  const patch = buildOffPatch(rows, selected, confirmed);
  const count = Object.keys(patch).length;
  const compatible = comparison && sameNutritionBasis(comparison.local, comparison.remote);
  const selectable = row => row.selectable && (!row.nutrient || confirmed);

  async function save() {
    if (saveRef.current || needsReload || !count || !comparison) return;
    saveRef.current = true;
    setSaving(true);
    setError("");
    onBusyChange?.(true);
    try {
      // Refresh local data before writing; reject a stale comparison.
      const latest = await getProduct(productId);
      if (!comparisonIsCurrent(comparison.local, latest, patch)) {
        throw new Error("Il prodotto è cambiato dopo il confronto. Ricarica i dati prima di salvare.");
      }
      const updated = await updateProduct(productId, patch);
      if (updated?.id !== productId) throw new Error("Risposta di aggiornamento non valida.");
      onSaved(updated);
    } catch (err) {
      setError("Aggiornamento non confermato: " + (err.message || "Errore sconosciuto") +
        ". Ripeti il confronto per verificare lo stato effettivo del catalogo.");
      setNeedsReload(true);
    } finally {
      saveRef.current = false;
      setSaving(false);
      onBusyChange?.(false);
    }
  }

  return (
    <section className="panel off-refresh-panel">
      <h2>Confronto con Open Food Facts</h2>
      <p>Seleziona solo i dati verificati. Nessun campo viene aggiornato senza il tuo consenso.</p>
      {loading && <p role="status">Recupero dati locali e Open Food Facts...</p>}
      {error && <p role="alert">{error}</p>}
      {comparison && (
        <>
          <p>Prodotto #{productId} · {comparison.local.name} · Barcode {comparison.local.barcode}</p>
          <p>Fonte: <a href={"https://world.openfoodfacts.org/product/" + encodeURIComponent(comparison.local.barcode)}
            target="_blank" rel="noreferrer">Open Food Facts</a>.</p>
          <p>Base locale: {comparison.local.nutrition_basis} · Base suggerita da OFF: {comparison.remote.nutrition_basis || "N/D"}.</p>
          <fieldset disabled={saving || needsReload}>
            {compatible ? (
              <label className="off-checkbox">
                <input type="checkbox" checked={confirmed} onChange={event => {
                  setConfirmed(event.target.checked);
                  if (!event.target.checked) setSelected(previous => previous.filter(key => !rows.some(row => row.key === key && row.nutrient)));
                }} />
                Confermo dall'etichetta che i valori nutrizionali esterni sono riferiti alla stessa base del prodotto locale.
              </label>
            ) : (
              <p className="catalog-incomplete">Le basi nutrizionali non coincidono. Importazione dei nutrienti bloccata.
                Se necessario, correggi la base e i valori nella modifica manuale.</p>
            )}
            <div className="catalog-actions">
              <button type="button" onClick={() => setSelected(rows.filter(row => row.status === "missing" && selectable(row)).map(row => row.key))}>
                Seleziona solo dati mancanti
              </button>
              <button type="button" onClick={() => setSelected([])}>Deseleziona tutto</button>
            </div>
            <label className="off-checkbox"><input type="checkbox" checked={showAll} onChange={event => setShowAll(event.target.checked)}/> Mostra anche i campi invariati o non disponibili</label>
            {!rows.some(row => row.selectable) && <p>Nessun aggiornamento disponibile per i campi utilizzabili. Puoi visualizzare tutti i dati con il controllo qui sopra.</p>}
            <div className="off-comparison-list">
              {rows.filter(row => showAll || row.selectable || row.status === "basis_mismatch").map(row => (
                <article className="off-comparison-row" data-status={row.status} key={row.key}>
                  <label className="off-checkbox">
                    <input type="checkbox" disabled={!selectable(row)}
                      checked={selected.includes(row.key) && selectable(row)}
                      onChange={event => setSelected(previous => event.target.checked
                        ? [...previous.filter(key => key !== row.key), row.key]
                        : previous.filter(key => key !== row.key))} />
                    <strong>{row.label}</strong>
                  </label>
                  <span>{statuses[row.status]}</span>
                  <div className="off-comparison-values">
                    <div><small>SmartFridge</small><p>{displayValue(row.current, row.unit)}</p></div>
                    <div><small>Open Food Facts</small><p>{displayValue(row.value, row.unit)}</p></div>
                  </div>
                </article>
              ))}
            </div>
            <p role="status">{count} campi selezionati. I dati mancanti in OFF non cancellano quelli locali.</p>
            <button className="off-apply" type="button" disabled={!count || saving || needsReload} onClick={save}>
              {saving ? "Salvataggio..." : "Applica aggiornamenti selezionati"}
            </button>
          </fieldset>
        </>
      )}
      <div className="catalog-actions">
        <button type="button" disabled={loading || saving} onClick={reload}>Ripeti confronto</button>
        <button type="button" disabled={saving} onClick={onCancel}>Annulla</button>
      </div>
    </section>
  );
}
