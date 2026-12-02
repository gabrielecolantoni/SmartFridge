import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { getInventory } from "../services/inventory";
import { getProducts } from "../services/products";
import { getExpiryStatus } from "../utils/inventoryFilters";
import { ALL_CATEGORY, buildInventoryEntries, inventoryCategories, visibleInventoryEntries, stockSummary } from "../utils/inventoryNavigation";
import InventoryBatchCard from "../components/InventoryBatchCard";
import InventoryAddForm from "../components/InventoryAddForm";
import InventoryEditForm from "../components/InventoryEditForm";
import ConsumptionForm from "../components/ConsumptionForm";
import ConsumptionResult from "../components/ConsumptionResult";
import ProductThumbnail from "../components/ProductThumbnail";
import ProductForm from "../components/ProductForm";
import ProductEditPanel from "../components/ProductEditPanel";
import OffRefreshPanel from "../components/OffRefreshPanel";
import DiscardBatchForm from "../components/DiscardBatchForm";
import { isLookupBarcode } from "../utils/offComparison";
import { NUTRIENTS, hasCompleteNutrition } from "../utils/catalogFilters";
import { formatNutritionNumber } from "../utils/nutritionUtils";
import { useAlerts } from "../context/AlertsContext";
import "./CatalogPage.css";
import SfIcon from "../components/SfIcon";
import "./InventoryPage.css";
import "./InventoryNavigation.css";

const expiryLabels = {expired:"Scaduto",expiring_today:"Scade oggi",expiring_soon:"In scadenza",ok:"Scadenza regolare",no_expiry:"Senza scadenza"};
const categoryIcons = {frutta:"🍎",verdura:"🥦",pane:"🍞","carne fresca":"🥩","pesce fresco":"🐟",latticini:"🥛",uova:"🥚","pasta e riso":"🍝",conserve:"🥫",surgelati:"❄️",legumi:"🫘",cereali:"🌾",biscotti:"🍪",bevande:"🥤",condimenti:"🧂"};
function ExpiryHint({group}) {
  if (!group?.active_batches) return null;
  const status=getExpiryStatus(group.next_expiry_date);
  return <span className={"expiry-status "+status}>{expiryLabels[status]}{group.next_expiry_date ? " · "+group.next_expiry_date.split("-").reverse().join("/") : ""}</span>;
}
function ProductRow({entry,onOpen,adding}) {
  return <button type="button" className="inv-nav-product" onClick={onOpen}>
    <ProductThumbnail src={entry.product?.image_url}/>
    <span className="inv-nav-copy">
      <strong>{entry.name}</strong>
      <small>{[entry.product?.brand,entry.category.name].filter(Boolean).join(" · ")}</small>
      <span className="inv-nav-stock">{stockSummary(entry.group)}</span>
      {!adding && <small><ExpiryHint group={entry.group}/></small>}
    </span>
    <SfIcon name="arrow" size={18}/>
  </button>;
}

function ProductDetail({entry,batches,adding,onBack,onSaved,feedback,onDismiss,onOperationChange,onReload}) {
  const [action,setAction]=useState(adding ? {mode:"add"} : null);
  const [busy,setBusy]=useState(false);
  const [showEmpty,setShowEmpty]=useState(false);
  const group=entry.group;
  const lots=group?.batches ?? [];
  const active=lots.filter(lot=>Number(lot.quantity_remaining)>0);
  const exhausted=lots.length-active.length;
  const activeLocations=[...new Set(active.map(lot=>lot.location).filter(Boolean))].sort();
  const canConsume=active.some(lot=>getExpiryStatus(lot.expiry_date)!=="expired");
  useEffect(()=>{
    onOperationChange(Boolean(action));
    return ()=>onOperationChange(false);
  },[action,onOperationChange]);
  function finish(message,result=null) {
    setAction(null);
    onSaved(entry.key,message,result);
  }
  function cancel() {
    if(busy) return;
    if(adding) onBack();
    else setAction(null);
  }
  if(action) return <div className="inv-nav-detail">
    <div className="inv-nav-detail-header"><ProductThumbnail src={entry.product?.image_url}/><div><h2>{entry.name}</h2><p>{entry.category.name}</p></div></div>
    {action.mode==="add" && entry.product && <>
      <button type="button" disabled={busy} onClick={cancel}>← Indietro</button>
      <InventoryAddForm product={entry.product} onBusyChange={setBusy} onSaved={()=>finish("Lotto aggiunto correttamente.")}/>
    </>}
    {action.mode==="discard" && <DiscardBatchForm batch={action.item} onCancel={cancel} onSaved={()=>finish("Lotto scartato. Scorte e notifiche aggiornate.")} onReload={()=>{setAction(null);onReload();}}/>}
    {action.mode==="product-edit" && <ProductEditPanel productId={entry.product.id} onBusyChange={setBusy} onCancel={cancel} onSaved={()=>finish("Prodotto aggiornato correttamente.")}/>}
    {action.mode==="off" && <OffRefreshPanel productId={entry.product.id} onBusyChange={setBusy} onCancel={cancel} onSaved={()=>finish("Prodotto aggiornato da Open Food Facts.")}/>}
    {action.mode==="edit" && <InventoryEditForm batch={action.item} onCancel={cancel} onSaved={()=>finish("Lotto aggiornato correttamente.")}/>}
    {(action.mode==="fefo"||action.mode==="manual") && <ConsumptionForm selection={action} batches={batches} onCancel={cancel} onSaved={(result,mode)=>finish("",{result,mode})}/>}
  </div>;
  return <div className="inv-nav-detail">
    <div className="inv-nav-detail-header">
      <ProductThumbnail src={entry.product?.image_url} large/>
      <div><h2>{entry.name}</h2><p>{[entry.product?.brand,entry.category.name].filter(Boolean).join(" · ")}</p>
        <small>{entry.product?.barcode || group?.barcode || "Senza barcode"}</small></div>
    </div>
    {feedback?.message && <p className="inventory-update-success" role="status">{feedback.message}</p>}
    {feedback?.result && <ConsumptionResult result={feedback.result.result} mode={feedback.result.mode} onClose={onDismiss}/>}
    <div className="inv-nav-summary">
      <small>Disponibilità</small><strong>{stockSummary(group)}</strong>
      <span>{active.length} lotti attivi{activeLocations.length ? " · "+activeLocations.join(", ") : ""}</span>
      <ExpiryHint group={group}/>
    </div>
    <div className="inv-nav-actions">
      <button type="button" className="primary" disabled={!entry.product} onClick={()=>setAction({mode:"add"})}>+ Aggiungi lotto</button>
      <button type="button" disabled={!group || group.product_id==null || !canConsume} onClick={()=>setAction({mode:"fefo",item:group})}>Consuma (FEFO)</button>
    </div>
    {entry.product ? <details className="inv-product-metadata">
      <summary>Informazioni prodotto e nutrizione</summary>
      <dl className="catalog-metadata">
        {[["ID",entry.product.id],["Marca",entry.product.brand||"N/D"],["Categoria",entry.category.name],["Barcode",entry.product.barcode||"Non presente"],["Confezione",entry.product.package_quantity||"N/D"]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <h3>Valori nutrizionali per {entry.product.nutrition_basis==="100ml"?"100 ml":"100 g"}</h3>
      <dl className="catalog-nutrients">{NUTRIENTS.map(([key,label,unit])=><div key={key}><dt>{label}</dt><dd>{formatNutritionNumber(entry.product[key])}{entry.product[key]!=null?" "+unit:""}</dd></div>)}</dl>
      {!hasCompleteNutrition(entry.product) && <p>Alcuni valori nutrizionali non sono disponibili.</p>}
      <div className="inv-nav-actions">
        <button type="button" onClick={()=>setAction({mode:"product-edit"})}>Modifica prodotto</button>
        <button type="button" disabled={!isLookupBarcode(entry.product.barcode)} onClick={()=>setAction({mode:"off"})}>Confronta Open Food Facts</button>
      </div>
      {!isLookupBarcode(entry.product.barcode) && <small>Il confronto richiede un barcode valido.</small>}
    </details>: <p>Informazioni del catalogo non disponibili per questo prodotto.</p>}
    <div className="inv-nav-lot-heading"><h3>Lotti</h3>
      {exhausted>0 && <label><input type="checkbox" checked={showEmpty} onChange={event=>setShowEmpty(event.target.checked)}/> Mostra lotti chiusi ({exhausted})</label>}
    </div>
    {!active.length && !showEmpty && <p className="inv-nav-empty">Nessun lotto attivo. Puoi aggiungere nuove scorte.</p>}
    <div className="inventory-batch-grid">
      {(showEmpty?lots:active).map(batch=><InventoryBatchCard key={batch.batch_id} batch={batch} onEdit={item=>setAction({mode:"edit",item})} onConsume={item=>setAction({mode:"manual",item})} onDiscard={item=>setAction({mode:"discard",item})}/>)}
    </div>
  </div>;
}

export default function InventoryPage() {
  const [params,setParams]=useSearchParams();
  const [batches,setBatches]=useState([]);
  const [products,setProducts]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [version,setVersion]=useState(0);
  const [createBusy,setCreateBusy]=useState(false);
  const {reloadAlerts}=useAlerts();
  const [feedback,setFeedback]=useState(null);
  const [operation,setOperation]=useState(false);
  const adding=params.get("mode")==="add";
  const creating=params.get("mode")==="create";
  const allProducts=params.get("scope")==="all";
  const category=params.get("category") || ALL_CATEGORY;
  const hasCategory=params.has("category");
  const search=params.get("search") || "";
  const productKey=params.get("product");
  const currentView=useRef({productKey,adding});
  currentView.current={productKey,adding};

  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setError("");
    Promise.all([getInventory({signal:controller.signal}),getProducts({signal:controller.signal})]).then(([stock,catalog])=>{
      if(!Array.isArray(stock)||!Array.isArray(catalog)||catalog.some(item=>item?.id==null||typeof item.name!=="string")) throw Error("Risposta inventario o catalogo non valida.");
      if(!controller.signal.aborted){setBatches(stock);setProducts(catalog);}
    }).catch(err=>{if(!controller.signal.aborted)setError(err.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[version]);

  const entries=useMemo(()=>buildInventoryEntries(products,batches),[products,batches]);
  const categories=useMemo(()=>inventoryCategories(entries,{adding,allProducts}),[entries,adding,allProducts]);
  const visible=useMemo(()=>visibleInventoryEntries(entries,{category,search,adding,allProducts}),[entries,category,search,adding,allProducts]);
  const selected=entries.find(entry=>entry.key===productKey && (!adding || entry.product));
  const categoryName=categories.find(item=>item.key===category)?.name || "Categoria";
  const listMode=hasCategory||Boolean(search.trim());

  function navigate(changes,replace=false) {
    const next=new URLSearchParams(params);
    for(const [key,value] of Object.entries(changes)){
      if(value==null||value==="")next.delete(key);else next.set(key,value);
    }
    setParams(next,{replace});
    if (!replace) window.scrollTo(0,0);
  }
  function refresh(){setLoading(true);setVersion(v=>v+1);}
  function onSaved(key,message,result){
    setFeedback({key,message,result});
    setOperation(false);
    if(adding && currentView.current.adding && currentView.current.productKey===key)navigate({mode:null},{replace:true});
    window.scrollTo(0,0);
    refresh();
    reloadAlerts();
  }
  function startAdd(){navigate({mode:"add",product:null,search:null,category:null});}
  function backToList(){navigate({product:null});}
  const inForm=creating || Boolean(selected && (operation||adding));
  return <section className="inventory-page inv-nav">
    <header className="inventory-page-header">
      <div><h2>{creating?"Nuovo prodotto":adding?"Aggiungi lotto":"Inventario"}</h2><p>{creating?"Registra un alimento.":adding?"Scegli un prodotto registrato.":"Prodotti e scorte, organizzati per categoria."}</p></div>
      {!inForm && <div className="inventory-header-actions">
        {!adding && !productKey && <><button className="primary" type="button" onClick={startAdd}>+ Aggiungi lotto</button><button type="button" disabled={loading||Boolean(error)} onClick={()=>navigate({mode:"create",product:null})}>+ Prodotto</button></>}
        <button type="button" disabled={loading} onClick={refresh} aria-label="Aggiorna inventario"><SfIcon name="refresh" size={18}/></button>
      </div>}
    </header>
    {!inForm && !adding && !productKey && <div className="inventory-view-selector inv-scope"><button type="button" className={!allProducts?"active":""} aria-pressed={!allProducts} onClick={()=>navigate({scope:null})}>In stock</button><button type="button" className={allProducts?"active":""} aria-pressed={allProducts} onClick={()=>navigate({scope:"all"})}>Tutti i prodotti</button></div>}
    {!inForm && <div className="inv-nav-search"><label htmlFor="inventory-search">Cerca prodotto</label><input id="inventory-search" type="search" value={search} placeholder="Nome, marca o barcode..." onChange={event=>navigate({search:event.target.value,product:null},true)}/></div>}
    {!inForm && (adding||listMode||productKey) && <nav className="inv-nav-breadcrumb" aria-label="Percorso inventario">
      <button type="button" onClick={()=>navigate({category:null,product:null,search:null})}>Categorie</button>
      {(hasCategory||productKey) && <><span aria-hidden="true">/</span><button type="button" onClick={()=>navigate({category,product:null})}>{categoryName}</button></>}
      {selected && <><span aria-hidden="true">/</span><span>{selected.name}</span></>}
    </nav>}
    {!inForm && selected && <button type="button" className="inv-nav-back" onClick={backToList}>← Torna ai prodotti</button>}
    {!inForm && adding && <button type="button" className="inv-nav-back" onClick={()=>navigate({mode:null,category:null,product:null,search:null})}>← Torna all'inventario</button>}
    {loading && <p role="status">Caricamento inventario...</p>}
    {!loading && error && <div className="inventory-error" role="alert">{error} <button type="button" onClick={refresh}>Riprova</button></div>}
    {!loading && !error && <>
      {creating ? <section className="panel inv-create-product"><button type="button" disabled={createBusy} onClick={()=>navigate({mode:null})}>← Torna all’inventario</button><ProductForm allowBarcodeEntry onBusyChange={setCreateBusy} onCancel={()=>navigate({mode:null})} onCreated={product=>{setFeedback({key:"product-"+product.id,message:"Prodotto creato correttamente."});navigate({mode:null,scope:"all",category:null,search:null,product:"product-"+product.id},{replace:true});refresh();}}/></section> : selected ? <ProductDetail key={selected.key+":"+adding} entry={selected} batches={batches} adding={adding} onBack={backToList} onSaved={onSaved}
        feedback={feedback?.key===selected.key?feedback:null} onDismiss={()=>setFeedback(null)} onOperationChange={setOperation} onReload={refresh}/>
      : productKey ? <div className="inv-nav-empty">Prodotto non disponibile. <button type="button" onClick={backToList}>Torna ai prodotti</button></div>
      : <>
        {listMode ? <>
          <div className="inv-nav-section-heading"><h3>{hasCategory?categoryName:"Risultati di ricerca"}</h3><span role="status">{visible.length} prodotti</span></div>
          <div className="inv-nav-product-grid">{visible.map(entry=><ProductRow key={entry.key} entry={entry} adding={adding} onOpen={()=>navigate({product:entry.key})}/>)}</div>
          {!visible.length && <div className="inv-nav-empty"><SfIcon name="box" size={30}/><p>{search?"Nessun prodotto corrisponde alla ricerca.":"Nessun prodotto disponibile in questa categoria."}</p>
            {search && <button type="button" onClick={()=>navigate({search:null},true)}>Cancella ricerca</button>}
            {!adding && <button type="button" onClick={()=>navigate({scope:"all",product:null})}>Mostra tutti i prodotti</button>}
          </div>}
        </> : <>
          <div className="inv-nav-section-heading"><h3>Categorie</h3><span>{categories[0].count} prodotti</span></div>
          <div className="inv-nav-category-grid">{categories.map(item=><button type="button" key={item.key} className={"inv-nav-category"+(item.key===ALL_CATEGORY?" all":"")} onClick={()=>navigate({category:item.key,product:null})}>
            <span className="inv-nav-category-icon" aria-hidden="true">{item.key===ALL_CATEGORY?<SfIcon name="box" size={28}/>:categoryIcons[item.name.toLowerCase()]||<SfIcon name="food" size={28}/>}</span>
            <strong>{item.name}</strong><small>{item.count} {item.count===1?"prodotto":"prodotti"}</small>
          </button>)}</div>
        </>}
        {!adding && !allProducts && <p className="inv-nav-scope-hint">Per consultare o reinserire prodotti senza scorte, seleziona Tutti i prodotti.</p>}
        {adding && <div className="inv-nav-new"><span>Non trovi il prodotto?</span><button type="button" onClick={()=>navigate({mode:"create",product:null})}>+ Nuovo prodotto</button><Link className="inventory-add-link" to="/scanner"><SfIcon name="scan" size={18}/> Scansiona o registra prodotto</Link></div>}
      </>}
    </>}
  </section>;
}
