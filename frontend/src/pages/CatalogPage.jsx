import { useEffect, useRef, useState } from "react";
import { getProducts } from "../services/products";
import ProductForm from "../components/ProductForm";
import ProductEditPanel from "../components/ProductEditPanel";
import OffRefreshPanel from "../components/OffRefreshPanel";
import { isLookupBarcode } from "../utils/offComparison";
import InventoryAddForm from "../components/InventoryAddForm";
import { formatNutritionNumber } from "../utils/nutritionUtils";
import {
  DEFAULT_CATALOG_FILTERS, NUTRIENTS, filterCatalog,
  getCatalogStats, getCatalogCategories, hasCompleteNutrition, hasBarcode
} from "../utils/catalogFilters";
import "./CatalogPage.css";

function NutritionDetails({ product }) {
  return (
    <>
      <h3>Valori nutrizionali per {product.nutrition_basis === "100ml" ? "100 ml" : "100 g"}</h3>
      <dl className="catalog-nutrients">
        {NUTRIENTS.map(([key, label, unit]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{formatNutritionNumber(product[key])}{product[key] != null ? " " + unit : ""}</dd>
          </div>
        ))}
      </dl>
      {!hasCompleteNutrition(product) && <p>Alcuni valori nutrizionali non sono disponibili.</p>}
    </>
  );
}

export default function CatalogPage() {
  const [products, setProducts] = useState([]);
  const [filters, setFilters] = useState(DEFAULT_CATALOG_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [version, setVersion] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [mode, setMode] = useState("list");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  function handleBusyChange(value) {
    busyRef.current = value;
    setBusy(value);
  }

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const data = await getProducts({ signal: controller.signal });
        if (!Array.isArray(data) || data.some(item =>
          !item || !Number.isInteger(item.id) || typeof item.name !== "string"
        )) {
          throw new Error("Formato del catalogo non valido.");
        }
        if (!controller.signal.aborted) {
          setProducts(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setProducts([]);
          setError(err.message || "Impossibile caricare il catalogo.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [version]);

  function reload() {
    if (busyRef.current || loading) return;
    setSelectedId(null);
    setMode("list");
    setMessage("");
    setError("");
    setLoading(true);
    setVersion(previous => previous + 1);
  }

  function goToList() {
    if (busyRef.current) return;
    setSelectedId(null);
    setMode("list");
    setMessage("");
    setError("");
    setLoading(true);
    setVersion(previous => previous + 1);
  }

  function openProduct(product) {
    if (busyRef.current) return;
    setSelectedId(product.id);
    setMode("detail");
    setMessage("");
  }

  function handleSaved(product, created = false) {
    setProducts(previous => [
      ...previous.filter(item => item.id !== product.id), product
    ]);
    setSelectedId(product.id);
    setMode("detail");
    setMessage(created ? "Prodotto creato correttamente." : "Prodotto aggiornato correttamente.");
  }

  function changeFilter(key, value) {
    setFilters(previous => ({ ...previous, [key]: value }));
  }

  const selected = products.find(product => product.id === selectedId);
  const stats = getCatalogStats(products);
  const categories = getCatalogCategories(products);
  const categoryFilter = categories.includes(filters.category) ? filters.category : "";
  const visible = filterCatalog(products, { ...filters, category: categoryFilter });

  return (
    <section className="catalog-page">
      <div className="panel">
        <h2>Catalogo prodotti</h2>
        <p>Consulta tutti i prodotti registrati, anche quelli non presenti nell'inventario.</p>
        {mode !== "list" && (
          <button type="button" disabled={busy} onClick={goToList}>Torna al catalogo</button>
        )}
        {message && <p role="status">{message}</p>}
        {mode === "list" && (
          <>
            <div className="catalog-actions">
              <button type="button" disabled={loading} onClick={reload}>Aggiorna catalogo</button>
              <button type="button" disabled={loading || Boolean(error)} onClick={() => {
                setMode("create");
                setMessage("");
              }}>Nuovo prodotto</button>
            </div>
            {loading ? <p role="status">Caricamento catalogo...</p> : error ? (
              <p role="alert">Impossibile recuperare il catalogo: {error}</p>
            ) : (
              <>
                <dl className="catalog-metrics">
                  {[
                    ["Prodotti registrati", stats.total],
                    ["Con barcode", stats.withBarcode],
                    ["Senza barcode", stats.withoutBarcode],
                    ["Nutrizione incompleta", stats.incomplete]
                  ].map(([label, value]) => (
                    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                  ))}
                </dl>
                <div className="catalog-filters">
                  <label>Cerca prodotto
                    <input type="search" value={filters.search} placeholder="Nome, marca, categoria, barcode"
                      onChange={event => changeFilter("search", event.target.value)} />
                  </label>
                  <label>Barcode
                    <select value={filters.barcode} onChange={event => changeFilter("barcode", event.target.value)}>
                      <option value="all">Tutti</option>
                      <option value="yes">Con barcode</option>
                      <option value="no">Senza barcode</option>
                    </select>
                  </label>
                  <label>Categoria
                    <select value={categoryFilter} onChange={event => changeFilter("category", event.target.value)}>
                      <option value="">Tutte</option>
                      {categories.map(category => <option key={category} value={category}>{category}</option>)}
                    </select>
                  </label>
                  <label>Valori nutrizionali
                    <select value={filters.nutrition} onChange={event => changeFilter("nutrition", event.target.value)}>
                      <option value="all">Tutti</option>
                      <option value="complete">Completi</option>
                      <option value="incomplete">Incompleti</option>
                    </select>
                  </label>
                  <label>Ordina per
                    <select value={filters.sort} onChange={event => changeFilter("sort", event.target.value)}>
                      <option value="name_asc">Nome A–Z</option>
                      <option value="name_desc">Nome Z–A</option>
                      <option value="id_desc">ID decrescente</option>
                      <option value="id_asc">ID crescente</option>
                    </select>
                  </label>
                  <button type="button" onClick={() => setFilters(DEFAULT_CATALOG_FILTERS)}>Azzera filtri</button>
                </div>
                <p role="status">{visible.length} di {stats.total} prodotti</p>
                {visible.length === 0 && <p>{stats.total === 0 ? "Il catalogo è vuoto." : "Nessun prodotto corrisponde ai filtri."}</p>}
                <div className="catalog-list">
                  {visible.map(product => (
                    <article key={product.id} className="catalog-item">
                      <h3>{product.name}</h3>
                      <p>{product.brand || "Senza marca"} · {product.category || "Senza categoria"}</p>
                      <p>#{product.id} · {hasBarcode(product) ? product.barcode : "Senza barcode"}</p>
                      <p>{formatNutritionNumber(product.kcal_100g)} kcal / {product.nutrition_basis === "100ml" ? "100 ml" : "100 g"}</p>
                      {!hasCompleteNutrition(product) && <p className="catalog-incomplete">Nutrizione incompleta</p>}
                      <button type="button" onClick={() => openProduct(product)}>Apri prodotto</button>
                    </article>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
      {mode === "create" && (
        <section className="panel">
          <ProductForm allowBarcodeEntry onCreated={product => handleSaved(product, true)}
            onCancel={goToList} onBusyChange={handleBusyChange} />
        </section>
      )}
      {selected && mode === "detail" && (
        <section className="panel product catalog-detail">
          {selected.image_url && <img src={selected.image_url} alt={selected.name} loading="lazy" />}
          <h2>{selected.name}</h2>
          <dl className="catalog-metadata">
            {[
              ["ID", selected.id], ["Barcode", selected.barcode || "Non presente"],
              ["Marca", selected.brand || "N/D"], ["Categoria", selected.category || "N/D"],
              ["Confezione", selected.package_quantity || "N/D"]
            ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
          <NutritionDetails product={selected} />
          <div className="catalog-actions">
            <button type="button" onClick={() => { setMessage(""); setMode("edit"); }}>Modifica prodotto</button>
            <button type="button" onClick={() => { setMessage(""); setMode("lot"); }}>Aggiungi lotto</button>
            <button type="button" disabled={!isLookupBarcode(selected.barcode)}
              onClick={() => { setMessage(""); setMode("off"); }}>Confronta con Open Food Facts</button>
          </div>
          {!isLookupBarcode(selected.barcode) && <p>Il confronto con Open Food Facts richiede un barcode valido.</p>}
        </section>
      )}
      {selected && mode === "off" && (
        <OffRefreshPanel key={selected.id} productId={selected.id}
          onSaved={updated => handleSaved(updated)} onCancel={() => setMode("detail")}
          onBusyChange={handleBusyChange} />
      )}
      {selected && mode === "edit" && (
        <ProductEditPanel key={selected.id} productId={selected.id}
          onSaved={handleSaved} onCancel={() => setMode("detail")} onBusyChange={handleBusyChange} />
      )}
      {selected && mode === "lot" && (
        <>
          <button type="button" disabled={busy} onClick={() => {
            if (!busyRef.current) setMode("detail");
          }}>Torna al prodotto</button>
          <InventoryAddForm key={selected.id} product={selected} onBusyChange={handleBusyChange} />
        </>
      )}
    </section>
  );
}
