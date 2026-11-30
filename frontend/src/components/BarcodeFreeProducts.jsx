import { useEffect, useState } from "react";
import { getProducts } from "../services/products";
import ProductForm from "./ProductForm";

function normalize(value) {
  return String(value ?? "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("it").trim();
}

export default function BarcodeFreeProducts({
  onSelect, onCreated, onClose, onBusyChange
}) {
  const [products, setProducts] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [version, setVersion] = useState(0);

  function reload() {
    setLoading(true);
    setError("");
    setVersion(previous => previous + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const data = await getProducts({ signal: controller.signal });
        if (!Array.isArray(data)) {
          throw new Error("Formato del catalogo non valido.");
        }
        if (controller.signal.aborted) return;
        setProducts(data.filter(item =>
          item && item.barcode === null &&
          Number.isInteger(item.id) && typeof item.name === "string"
        ).sort((a, b) => a.name.localeCompare(b.name, "it") || a.id - b.id));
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

  const search = normalize(query);
  const matches = products.filter(product =>
    normalize([product.name, product.brand, product.category].join(" ")).includes(search)
  );

  return (
    <section className="panel barcode-free-products">
      <h2>Prodotti senza barcode</h2>
      {creating ? (
        <ProductForm
          barcode={null}
          initial={{ name: query.trim().slice(0, 200) }}
          onCreated={onCreated}
          onBusyChange={onBusyChange}
          onCancel={() => { setCreating(false); reload(); }}
        />
      ) : (
        <>
          <p>Seleziona un alimento già registrato oppure creane uno nuovo.</p>
          <label htmlFor="barcode-free-search">Cerca per nome, marca o categoria</label>
          <input id="barcode-free-search" type="search" value={query}
            onChange={event => setQuery(event.target.value)} />
          {loading && <p role="status">Caricamento catalogo...</p>}
          {error && <p role="alert">{error}</p>}
          <button type="button" disabled={loading} onClick={reload}>Aggiorna catalogo</button>
          {!loading && !error && (
            <>
              <p>{matches.length} prodotti trovati</p>
              <div className="barcode-free-list">
                {matches.map(product => (
                  <button type="button" key={product.id}
                    className="barcode-free-item" onClick={() => onSelect(product)}>
                    <strong>{product.name}</strong>
                    <span>#{product.id} · {product.brand || "Senza marca"} · {product.category || "Senza categoria"}</span>
                  </button>
                ))}
              </div>
              <p>Controlla i risultati prima di creare un nuovo prodotto.</p>
              <button type="button" onClick={() => setCreating(true)}>Crea nuovo prodotto senza barcode</button>
            </>
          )}
          <button type="button" onClick={onClose}>Torna allo scanner</button>
        </>
      )}
    </section>
  );
}
