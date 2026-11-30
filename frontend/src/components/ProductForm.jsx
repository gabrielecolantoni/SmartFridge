import { useRef, useState } from "react";
import { createProduct } from "../services/products";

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
  barcode = null, initial = {}, imported = false, onCreated, onCancel, onBusyChange
}) {
  const [values, setValues] = useState(() => ({
    ...Object.fromEntries(fields.map(([key]) => [key, String(initial[key] ?? "")])),
    ...Object.fromEntries(nutrients.map(([key]) => [key, String(initial[key] ?? "")])),
    nutrition_basis: imported ? "" : "100g"
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);

  function change(key, value) {
    setValues(previous => ({ ...previous, [key]: value }));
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
    const payload = {
      barcode: barcode ?? null,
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
    lock.current = true;
    setSaving(true);
    onBusyChange?.(true);
    try {
      const created = await createProduct(payload);
      if (!created || !Number.isInteger(created.id)) {
        throw new Error("Risposta di salvataggio non valida. Verifica il catalogo prima di riprovare.");
      }
      onCreated(created);
    } catch (err) {
      setError(err.status === 409
        ? (barcode ? "Barcode già registrato. Annulla e cerca nuovamente il prodotto nel catalogo." : "Conflitto nel catalogo. Annulla e verifica i prodotti esistenti.")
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
      <h3>{imported ? "Verifica dati Open Food Facts" : "Nuovo prodotto manuale"}</h3>
      <p>Barcode: <strong>{barcode ?? "Non presente"}</strong></p>
      {imported && (
        <p>Fonte: <a href={"https://world.openfoodfacts.org/product/" + encodeURIComponent(barcode)}
          target="_blank" rel="noreferrer">Open Food Facts</a>.
          Verifica i dati sull'etichetta, in particolare la base per 100 g o 100 ml.
          La base suggerita dal servizio ({initial.nutrition_basis ?? "N/D"}) non è una conferma.
        </p>
      )}
      <fieldset disabled={saving}>
        {fields.map(([key, label, max]) => (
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
        <p>Lascia vuoto un valore sconosciuto. Zero indica un valore effettivamente pari a zero.</p>
        {nutrients.map(([key, label]) => (
          <label key={key}>{label}
            <input type="number" min="0" step="any" value={values[key]}
              onChange={event => change(key, event.target.value)} />
          </label>
        ))}
        <button type="submit">{saving ? "Salvataggio..." : "Salva nel catalogo"}</button>
        <button type="button" onClick={onCancel}>Annulla</button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
