import { useEffect, useState } from "react";
import { getProduct } from "../services/products";
import ProductForm from "./ProductForm";

export default function ProductEditPanel({ productId, onSaved, onCancel, onBusyChange }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const result = await getProduct(productId, { signal: controller.signal });
        if (!result || result.id !== productId || typeof result.name !== "string") {
          throw new Error("Dettaglio prodotto non valido.");
        }
        if (!controller.signal.aborted) setDetail(result);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message || "Impossibile caricare il prodotto.");
      }
    }
    load();
    return () => controller.abort();
  }, [productId, version]);

  return (
    <section className="panel product-edit-panel">
      {detail ? (
        <ProductForm
          key={detail.id}
          editing
          initial={detail}
          onCreated={onSaved}
          onCancel={onCancel}
          onBusyChange={onBusyChange}
        />
      ) : (
        <>
          <h2>Modifica prodotto</h2>
          {error ? (
            <>
              <p role="alert">{error}</p>
              <button type="button" onClick={() => {
                setError("");
                setVersion(previous => previous + 1);
              }}>Riprova</button>
            </>
          ) : <p role="status">Caricamento informazioni complete...</p>}
          <button type="button" onClick={onCancel}>Annulla</button>
        </>
      )}
    </section>
  );
}
