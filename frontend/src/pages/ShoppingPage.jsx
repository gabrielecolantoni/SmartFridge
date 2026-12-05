import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import SfIcon from "../components/SfIcon";
import { getProducts } from "../services/products";
import * as api from "../services/shopping";
import "./ShoppingPage.css";

const format = value => new Intl.NumberFormat("it-IT", { maximumFractionDigits: 6 }).format(value);
const qty = (value, unit) => format(value) + " " + (unit === "pcs" ? "pz" : unit);
function Units({ value, onChange }) {
  return <select value={value} onChange={e => onChange(e.target.value)}>
    <option value="g">g</option><option value="ml">ml</option><option value="pcs">pz</option>
  </select>;
}
function ProductSelect({ products, value, onChange, free = false }) {
  return <select value={value} onChange={e => onChange(e.target.value)} required={!free}>
    <option value="">{free ? "Prodotto libero" : "Seleziona prodotto"}</option>
    {products.map(p => <option key={p.id} value={p.id}>{p.name}{p.brand ? " · " + p.brand : ""}</option>)}
  </select>;
}

export default function ShoppingPage() {
  const [items,setItems] = useState([]);
  const [targets,setTargets] = useState([]);
  const [products,setProducts] = useState([]);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [product,setProduct] = useState("");
  const [name,setName] = useState("");
  const [amount,setAmount] = useState("1");
  const [unit,setUnit] = useState("pcs");
  const [note,setNote] = useState("");
  const [targetProduct,setTargetProduct] = useState("");
  const [targetAmount,setTargetAmount] = useState("");
  const [targetUnit,setTargetUnit] = useState("g");
  const [editing,setEditing] = useState(null);
  const [editAmount,setEditAmount] = useState("");
  const lock = useRef(false);
  const alive = useRef(false);

  async function reload(signal) {
    const [list,rules,catalog] = await Promise.all([
      api.getShoppingItems({ signal, cache:"no-store" }),
      api.getStockTargets({ signal, cache:"no-store" }),
      getProducts({ signal })
    ]);
    if (!alive.current || signal?.aborted) return;
    setItems(list);
    setTargets(rules);
    setProducts(Array.isArray(catalog) ? catalog : catalog.products || []);
  }
  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    reload(controller.signal).catch(e => {
      if (!controller.signal.aborted) setError(e.message);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { alive.current = false; controller.abort(); };
  }, []);

  async function action(fn, message) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(""); setNotice("");
    let changed = false;
    try {
      await fn();
      changed = true;
      if (alive.current) setNotice(message || "");
      await reload();
    } catch (e) {
      if (alive.current) {
        setError(changed ? "Modifica salvata, aggiornamento non riuscito: premi Aggiorna." : e.message);
        if (e.status === 409) {
          try { await reload(); } catch { /* Keep original error. */ }
        }
      }
    } finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  const pending = items.filter(i => !i.purchased);
  const purchased = items.filter(i => i.purchased);
  const suggestions = targets.filter(t => t.suggested_quantity > 0);

  function add(event) {
    event.preventDefault();
    const body = { product_id:product ? Number(product) : null, name:product ? null : name.trim(),
      quantity:Number(amount), unit, note:note.trim() };
    if (!product && !body.name) return;
    action(async () => { await api.addShoppingItem(body); setName(""); setAmount("1"); setNote(""); }, "Prodotto aggiunto.");
  }
  function saveTarget(event) {
    event.preventDefault();
    if (!targetProduct) return;
    action(() => api.setStockTarget(Number(targetProduct),targetUnit,Number(targetAmount)), "Scorta obiettivo salvata.");
  }
  function itemRow(item) {
    return <article className={"shopping-row" + (item.purchased ? " purchased" : "")} key={item.id}>
      <input type="checkbox" checked={item.purchased} disabled={busy}
        aria-label={(item.purchased ? "Da acquistare: " : "Acquistato: ") + item.name}
        onChange={e => action(() => api.updateShoppingItem(item.id,{ purchased:e.target.checked }))} />
      <div className="shopping-row-main">
        <strong>{item.name}{item.brand ? " · " + item.brand : ""}</strong>
        <small>{qty(item.quantity,item.unit)}{item.note ? " · " + item.note : ""}</small>
        {editing === item.id && <form className="shopping-edit" onSubmit={e => {
          e.preventDefault();
          action(async () => { await api.updateShoppingItem(item.id,{quantity:Number(editAmount)}); setEditing(null); }, "Quantità aggiornata.");
        }}>
          <label>Quantità ({item.unit})<input type="number" min="0.000001" max="1000000000" step="any" required value={editAmount} onChange={e=>setEditAmount(e.target.value)} /></label>
          <button type="submit" disabled={busy}>Salva</button><button type="button" onClick={()=>setEditing(null)}>Annulla</button>
        </form>}
      </div>
      <button type="button" disabled={busy} onClick={()=>{setEditing(item.id);setEditAmount(String(item.quantity));}}>Modifica</button>
      <button type="button" disabled={busy} aria-label={"Elimina " + item.name} onClick={()=>action(()=>api.deleteShoppingItem(item.id),"Voce eliminata.")}>Elimina</button>
    </article>;
  }

  return <section className="shopping-page" aria-labelledby="shopping-title">
    <div className="shopping-heading">
      <span className="shopping-icon"><SfIcon name="cart" size={28}/></span>
      <div><h1 id="shopping-title">Lista della spesa</h1><p>{pending.length} da acquistare · {purchased.length} acquistati</p></div>
      <button type="button" disabled={busy || loading} onClick={()=>action(()=>Promise.resolve(),"Lista aggiornata.")}>Aggiorna</button>
    </div>
    <p className="shopping-muted">Lista condivisa sul Raspberry Pi. Spuntare un acquisto non modifica l'inventario: registra i nuovi lotti separatamente.</p>
    {error && <p className="shopping-error" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {loading ? <p role="status">Caricamento lista...</p> : <>
      <div className="shopping-card">
        <h2>Da acquistare</h2>
        {!pending.length && <p className="shopping-muted">Non ci sono prodotti da acquistare.</p>}
        {pending.map(itemRow)}
        {!!purchased.length && <><h2>Acquistati</h2>{purchased.map(itemRow)}
          <button type="button" disabled={busy} onClick={()=>action(api.clearPurchased,"Acquistati rimossi.")}>Rimuovi acquistati</button></>}
      </div>
      <div className="shopping-card">
        <h2>Aggiungi prodotto</h2>
        <form className="shopping-form" onSubmit={add}>
          <label>Dal catalogo (opzionale)<ProductSelect products={products} value={product} onChange={setProduct} free /></label>
          {!product && <label>Nome<input required maxLength={200} value={name} onChange={e=>setName(e.target.value)} /></label>}
          <div className="shopping-fields">
            <label>Quantità<input type="number" min="0.000001" max="1000000000" step="any" required value={amount} onChange={e=>setAmount(e.target.value)} /></label>
            <label>Unità<Units value={unit} onChange={setUnit}/></label>
          </div>
          <label>Nota (facoltativa)<input maxLength={300} value={note} onChange={e=>setNote(e.target.value)} /></label>
          <button className="primary" type="submit" disabled={busy}>Aggiungi alla lista</button>
        </form>
      </div>
      <div className="shopping-card">
        <h2>Acquisti consigliati</h2>
        <p className="shopping-muted">Calcolati rispetto alle scorte obiettivo, escludendo lotti scaduti e quantità già in lista. Le scorte senza data vengono conteggiate ma vanno verificate.</p>
        {!suggestions.length && <p className="shopping-muted">{targets.length ? "Nessuna quantità mancante secondo gli obiettivi." : "Configura almeno una scorta obiettivo per ricevere suggerimenti."}</p>}
        {suggestions.map(row=><article className="shopping-row" key={row.product_id+"-"+row.unit}>
          <div className="shopping-row-main"><strong>{row.name}</strong>
            <small>Da aggiungere: {qty(row.suggested_quantity,row.unit)}</small>
            <small>Obiettivo {qty(row.target_quantity,row.unit)} · già in lista {qty(row.pending_quantity,row.unit)}</small>
            {row.unknown_expiry_quantity > 0 && <small>Da verificare: {qty(row.unknown_expiry_quantity,row.unit)} senza scadenza</small>}
          </div>
          <button type="button" disabled={busy} onClick={()=>action(()=>api.acceptRecommendation(row),"Suggerimento aggiunto.")}>Aggiungi</button>
        </article>)}
        <p><Link to="/assistant">Chiedi altri consigli all'assistente AI</Link></p>
      </div>
      <div className="shopping-card">
        <h2>Scorte obiettivo</h2>
        <p className="shopping-muted">Imposta la quantità che desideri mantenere per ciascun prodotto. Non è ancora una previsione dei consumi.</p>
        {targets.map(row=><article className="shopping-row" key={row.product_id+"-"+row.unit}>
          <div className="shopping-row-main"><strong>{row.name}</strong>
            <small>Obiettivo {qty(row.target_quantity,row.unit)} · non scaduto {qty(row.nonexpired_quantity,row.unit)}</small>
            <small>Senza data {qty(row.unknown_expiry_quantity,row.unit)} · scaduto {qty(row.expired_quantity,row.unit)}</small>
          </div>
          <button type="button" disabled={busy} onClick={()=>{setTargetProduct(String(row.product_id));setTargetUnit(row.unit);setTargetAmount(String(row.target_quantity));}}>Modifica</button>
          <button type="button" disabled={busy} onClick={()=>action(()=>api.deleteStockTarget(row.product_id,row.unit),"Obiettivo rimosso.")}>Elimina</button>
        </article>)}
        <form className="shopping-form" onSubmit={saveTarget}>
          <label>Prodotto<ProductSelect products={products} value={targetProduct} onChange={setTargetProduct} /></label>
          <div className="shopping-fields">
            <label>Quantità obiettivo<input required type="number" step="any" min="0.000001" max="1000000000" value={targetAmount} onChange={e=>setTargetAmount(e.target.value)} /></label>
            <label>Unità<Units value={targetUnit} onChange={setTargetUnit}/></label>
          </div>
          <button className="primary" type="submit" disabled={busy}>Salva obiettivo</button>
        </form>
      </div>
    </>}
  </section>;
}
