import { useState } from "react";
import useCategories from "../utils/useCategories";

export default function CategorySelect({ value, onChange }) {
  const { categories, loading, error, reload } = useCategories();
  const [custom, setCustom] = useState(false);
  const names = [...new Set([...categories.map(item => item.name), ...(value && !custom ? [value] : [])])]
    .sort((a,b) => a.localeCompare(b, "it"));
  return <div className="category-select-field">
    <label>Categoria
      <select value={custom ? "custom" : value ? "name:" + value : ""} onChange={event => {
        const selected = event.target.value;
        setCustom(selected === "custom");
        onChange(selected.startsWith("name:") ? selected.slice(5) : "");
      }}>
        <option value="">Senza categoria</option>
        {names.map(name => <option key={name} value={"name:" + name}>{name}</option>)}
        <option value="custom">+ Nuova categoria...</option>
      </select>
    </label>
    {custom && <label>Nome nuova categoria<input maxLength={100} value={value} onChange={event => onChange(event.target.value)} placeholder="Es. Frutta secca"/></label>}
    {loading && <small>Caricamento categorie...</small>}
    {error && <p role="status">Elenco non disponibile. Puoi usare una categoria esistente o inserirne una nuova. <button type="button" onClick={reload}>Riprova</button></p>}
  </div>;
}
