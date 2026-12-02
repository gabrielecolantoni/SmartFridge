import { useRef, useState } from "react";
import { discardInventoryBatch } from "../services/inventory";
import { getExpiryStatus } from "../utils/inventoryFilters";

export default function DiscardBatchForm({ batch, onSaved, onCancel, onReload }) {
  const lock=useRef(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const reason=getExpiryStatus(batch.expiry_date)==="expired"?"expired":"other";
  async function submit(event) {
    event.preventDefault();
    if(lock.current || error) return;
    lock.current=true;setBusy(true);
    try {
      const result=await discardInventoryBatch(batch.batch_id,Number(batch.quantity_remaining),reason);
      onSaved(result);
    } catch(err) {
      setError("Scarto non confermato: "+err.message+". Aggiorna i dati prima di riprovare.");
    } finally {lock.current=false;setBusy(false);}
  }
  return <section className="panel inv-discard">
    <h3>Scarta lotto #{batch.batch_id}</h3>
    <p>{batch.product} · {batch.location}</p>
    <p>Rimuovi dalle scorte <strong>{batch.quantity_remaining} {batch.unit}</strong> rimanenti?</p>
    <p>Motivo: {reason==="expired"?"Scadenza superata":"Altro scarto"}. Questa operazione non registra calorie o consumi. Il lotto resta nello storico; lo scarto non è annullabile dall'app.</p>
    <form onSubmit={submit}>
      <div className="inv-nav-actions">
        <button type="button" disabled={busy} onClick={onCancel}>Annulla</button>
        <button type="submit" className="inventory-discard-button" disabled={busy||Boolean(error)}>{busy?"Salvataggio...":"Conferma scarto"}</button>
      </div>
    </form>
    {error && <p role="alert" className="inventory-error">{error} <button type="button" onClick={onReload}>Aggiorna inventario</button></p>}
  </section>;
}
