import { useRef, useState } from "react";
import { Link } from "react-router";
import useCategories from "../utils/useCategories";
import { saveCategory } from "../services/categories";
import { categoryKey } from "../utils/categoryExpiry";
import { getWarningDays, saveWarningDays, WARNING_DAY_OPTIONS } from "../utils/expirySettings";
import SfIcon from "../components/SfIcon";
import "./SettingsPage.css";

export default function SettingsPage({ theme, onThemeChange }) {
  const { categories, loading, error, reload } = useCategories();
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("");
  const [days, setDays] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [saveError, setSaveError] = useState("");
  const [warningDays, setWarningDays] = useState(getWarningDays);
  const lock = useRef(false);

  function choose(value) {
    setSelected(value);
    const category = categories.find(item => categoryKey(item.name) === value);
    setName(category?.name ?? "");
    setDays(category?.default_expiry_days == null ? "" : String(category.default_expiry_days));
    setFeedback("");
    setSaveError("");
  }
  async function submit(event) {
    event.preventDefault();
    if (lock.current || loading || error) return;
    const trimmed = name.trim();
    const duration = days === "" ? null : Number(days);
    if (!trimmed || (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 3650))) {
      setSaveError("Inserisci un nome e una durata intera da 1 a 3650 giorni, oppure lascia vuota la durata.");
      return;
    }
    if (!selected && categories.some(item => categoryKey(item.name) === categoryKey(trimmed))) {
      setSaveError("Categoria già presente: selezionala dall'elenco per modificare la durata.");
      return;
    }
    lock.current = true;
    setSaving(true);
    setFeedback("");
    setSaveError("");
    try {
      const result = await saveCategory(trimmed, duration);
      setSelected(categoryKey(result.name));
      setName(result.name);
      setDays(result.default_expiry_days == null ? "" : String(result.default_expiry_days));
      setFeedback("Categoria salvata. La regola vale per i prossimi lotti.");
      reload();
    } catch (err) {
      setSaveError("Salvataggio non confermato: " + err.message + ". Ricarica le categorie prima di riprovare.");
      reload();
    } finally { lock.current = false; setSaving(false); }
  }
  return <section className="settings-page">
    <h2>Impostazioni</h2>
    <p className="settings-intro">Preferenze e gestione delle regole di SmartFridge.</p>
    <section className="panel settings-section">
      <h3><SfIcon name="settings"/> Aspetto</h3>
      <label>Tema Dashboard
        <select value={theme} onChange={event => onThemeChange(event.target.value)}>
          <option value="dark">Scuro</option><option value="light">Chiaro</option><option value="system">Sistema</option>
        </select>
      </label>
      <small>Preferenza locale al dispositivo. Le pagine operative restano scure per ora.</small>
    </section>
    <section className="panel settings-section">
      <h3><SfIcon name="bell"/> Scadenze e notifiche</h3>
      <label>Preavviso Dashboard
        <select value={warningDays} onChange={event => {
          const value = Number(event.target.value); saveWarningDays(value); setWarningDays(value);
        }}>{WARNING_DAY_OPTIONS.map(value => <option key={value} value={value}>{value} giorni</option>)}</select>
      </label>
      <small>Questa preferenza riguarda la Dashboard e non cambia il ricalcolo notifiche, che resta a 7 giorni.</small>
      <Link to="/alerts">Apri centro notifiche</Link>
    </section>
    <section className="panel settings-section">
      <h3><SfIcon name="book"/> Categorie e durate indicative</h3>
      <p>Le regole sono condivise tra tutti i dispositivi. Le durate sono stime personalizzate, non garanzie di sicurezza: segui l'etichetta e le condizioni di conservazione.</p>
      {loading && <p role="status">Caricamento categorie...</p>}
      {error && <p role="alert">{error} <button type="button" onClick={reload}>Riprova</button></p>}
      {feedback && <p role="status" className="settings-success">{feedback}</p>}
      {saveError && <p role="alert">{saveError}</p>}
      <form onSubmit={submit}>
        <fieldset disabled={saving || loading || Boolean(error)}>
          <label>Categoria
            <select value={selected} onChange={event => choose(event.target.value)}>
              <option value="">+ Nuova categoria</option>
              {categories.map(item => <option key={categoryKey(item.name)} value={categoryKey(item.name)}>{item.name}{item.default_expiry_days != null ? " · " + item.default_expiry_days + " gg" : ""}</option>)}
            </select>
          </label>
          {!selected && <label>Nome categoria<input required maxLength={100} value={name} onChange={event => setName(event.target.value)}/></label>}
          <label>Durata indicativa dall'acquisto (giorni)
            <input type="number" min="1" max="3650" step="1" inputMode="numeric" value={days} onChange={event => setDays(event.target.value)} placeholder="Non impostata"/>
          </label>
          <small>Lascia vuoto per disattivare la proposta automatica. I lotti già registrati non vengono modificati.</small>
          <button type="submit" className="primary">{saving ? "Salvataggio..." : "Salva categoria"}</button>
        </fieldset>
      </form>
      <details className="settings-category-list">
        <summary>Tutte le categorie ({categories.length})</summary>
        {categories.map(item => <button key={categoryKey(item.name)} type="button" disabled={saving || loading || Boolean(error)} onClick={() => choose(categoryKey(item.name))}>
          <span>{item.name}</span><small>{item.default_expiry_days == null ? "Non impostata" : item.default_expiry_days + " giorni"}</small>
        </button>)}
      </details>
    </section>
    <section className="panel settings-section">
      <h3><SfIcon name="scan"/> Fotocamera</h3>
      <p>La fotocamera preferita è salvata nel browser. Puoi cambiarla nelle impostazioni dello Scanner.</p>
      <Link to="/scanner">Apri scanner</Link>
    </section>
  </section>;
}
