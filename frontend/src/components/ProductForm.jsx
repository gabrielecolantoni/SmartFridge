import { useRef, useState } from "react";
import { createProduct, updateProduct } from "../services/products";
import CategorySelect from "./CategorySelect";

const fields = [
  ["name", "Nome prodotto", 200],
  ["brand", "Marca", 100],
  ["category", "Categoria", 100],
  ["package_quantity", "Formato confezione", 100]
];
const nutrients = [
  ["kcal_100g", "Energia (kcal)"],
  ["protein_100g", "Proteine (g)"],
  ["carbs_100g", "Carboidrati (g)"],
  ["fat_100g", "Grassi (g)"]
];

export default function ProductForm({
  barcode = null, initial = {}, imported = false, editing = false,
  allowBarcodeEntry = false, onCreated, onCancel, onBusyChange
}) {
  const editableBarcode = editing || (allowBarcodeEntry && !imported);
  const [values, setValues] = useState(() => ({
    ...Object.fromEntries(fields.map(([key]) => [key, String(initial[key] ?? "")])),
    ...Object.fromEntries(nutrients.map(([key]) => [key, String(initial[key] ?? "")])),
    barcode: String(editing ? initial.barcode ?? "" : barcode ?? ""),
    nutrition_basis: editing ? initial.nutrition_basis : imported ? "" : "100g"
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);

  function change(key, value) {
    setValues(previous => {
      if (key === "nutrition_basis" && editing && value !== previous.nutrition_basis) {
        return {
          ...previous,
          [key]: value,
          ...Object.fromEntries(nutrients.map(([field]) => [field, ""]))
        };
      }
      return { ...previous, [key]: value };
    });
  }

  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    setError("");
    const name = values.name.trim();
    if (!name || !["100g", "100ml"].includes(values.nutrition_basis)) {
      setError("Inserisci il nome e conferma la base nutrizionale.");
      return;
    }
    const selectedBarcode = editableBarcode ? values.barcode.trim() || null : barcode ?? null;
    if (selectedBarcode !== null && !/^(?:[0-9]{8}|[0-9]{12,14})$/.test(selectedBarcode)) {
      setError("Il barcode deve contenere 8, 12, 13 o 14 cifre.");
      return;
    }
    const payload = {
      barcode: selectedBarcode,
      name,
      brand: values.brand.trim() || null,
      category: values.category.trim() || null,
      package_quantity: values.package_quantity.trim() || null,
      nutrition_basis: values.nutrition_basis,
      image_url: typeof initial.image_url === "string" && /^https?:\/\//i.test(initial.image_url)
        ? initial.image_url : null,
      original_name: initial.original_name ?? null,
      name_language: initial.name_language ?? null
    };
    for (const [key] of nutrients) {
      const raw = values[key].trim();
      const number = raw === "" ? null : Number(raw);
      if (number !== null && (!Number.isFinite(number) || number < 0)) {
        setError("I valori nutrizionali devono essere numeri non negativi.");
        return;
      }
      payload[key] = number;
    }
    let changes = payload;
    if (editing) {
      // Only editable fields are sent; preserve import metadata and unchanged fields.
      const keys = ["barcode", "nutrition_basis", ...fields.map(([key]) => key), ...nutrients.map(([key]) => key)];
      changes = Object.fromEntries(keys.filter(key => {
        if (values.nutrition_basis !== initial.nutrition_basis &&
            nutrients.some(([field]) => field === key)) return true;
        return payload[key] !== (initial[key] ?? null);
      }).map(key => [key, payload[key]]));
      if (Object.keys(changes).length === 0) {
        onCancel();
        return;
      }
    }
    lock.current = true;
    setSaving(true);
    onBusyChange?.(true);
    try {
      const created = editing
        ? await updateProduct(initial.id, changes)
        : await createProduct(payload);
      if (!created || !Number.isInteger(created.id) || (editing && created.id !== initial.id)) {
        throw new Error("Risposta di salvataggio non valida. Verifica il catalogo prima di riprovare.");
      }
      onCreated(created);
    } catch (err) {
      setError(err.status === 409
        ? (editing ? "Conflitto: il barcode potrebbe essere già assegnato a un altro prodotto. " + err.message : selectedBarcode ? "Barcode già registrato. Annulla e cerca nuovamente il prodotto nel catalogo." : "Conflitto nel catalogo. Annulla e verifica i prodotti esistenti.")
        : (!err.status || err.status >= 500
            ? "Salvataggio non confermato. Annulla e verifica il catalogo prima di riprovare: " + (err.message || "")
            : err.message || "Salvataggio non riuscito."));
    } finally {
      lock.current = false;
      setSaving(false);
      onBusyChange?.(false);
    }
  }

  return (
    <form className="product-create-form" onSubmit={submit}>
      <h3>{editing ? "Modifica prodotto" : imported ? "Verifica dati Open Food Facts" : "Nuovo prodotto manuale"}</h3>
      {editing ? (
        <p>Prodotto #{initial.id}. I valori nutrizionali aggiornati valgono per i consumi futuri.
          Le quantità e le unità dei lotti esistenti non vengono convertite.</p>
      ) : !editableBarcode ? <p>Barcode: <strong>{barcode ?? "Non presente"}</strong></p> : null}
      {imported && (
        <p>Fonte: <a href={"https://world.openfoodfacts.org/product/" + encodeURIComponent(barcode)}
          target="_blank" rel="noreferrer">Open Food Facts</a>.
          Verifica i dati sull'etichetta, in particolare la base per 100 g o 100 ml.
          La base suggerita dal servizio ({initial.nutrition_basis ?? "N/D"}) non è una conferma.
        </p>
      )}
      <fieldset disabled={saving}>
        {editableBarcode && (
          <label>Barcode (facoltativo)
            <input type="text" inputMode="numeric" maxLength={14} value={values.barcode}
              onChange={event => change("barcode", event.target.value)} />
            <small>{editing ? "Lascia vuoto per rimuovere il barcode." : "Lascia vuoto se il prodotto non ha un barcode."}</small>
          </label>
        )}
        {fields.map(([key, label, max]) => key === "category" ? (
          <CategorySelect key={key} value={values.category} onChange={value => change("category", value)} />
        ) : (
          <label key={key}>{label}
            <input value={values[key]} maxLength={max} required={key === "name"}
              onChange={event => change(key, event.target.value)} />
          </label>
        ))}
        <label>Base nutrizionale
          <select required value={values.nutrition_basis}
            onChange={event => change("nutrition_basis", event.target.value)}>
            <option value="">Seleziona dopo verifica</option>
            <option value="100g">Per 100 g</option>
            <option value="100ml">Per 100 ml</option>
          </select>
        </label>
        {editing && (
          <p>Se cambi la base nutrizionale, i campi vengono svuotati: reinserisci i valori
            corretti per la nuova base. Non viene effettuata alcuna conversione automatica.
            I consumi in unità incompatibili non avranno valori nutrizionali calcolabili.</p>
        )}
        <p>Lascia vuoto un valore sconosciuto. Zero indica un valore effettivamente pari a zero.</p>
        {nutrients.map(([key, label]) => (
          <label key={key}>{label}
            <input type="number" min="0" step="any" value={values[key]}
              onChange={event => change(key, event.target.value)} />
          </label>
        ))}
        <button type="submit">{saving ? "Salvataggio..." : editing ? "Salva modifiche" : "Salva nel catalogo"}</button>
        <button type="button" onClick={onCancel}>Annulla</button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
