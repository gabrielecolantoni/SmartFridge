
import { useEffect, useState } from "react";

import { getInventory } from "../services/inventory";
import InventoryBatchCard from "../components/InventoryBatchCard";

import InventoryFilters from "../components/InventoryFilters";
import { filterInventory } from "../utils/inventoryFilters";

import InventoryProductCard from "../components/InventoryProductCard";
import { groupInventory } from "../utils/inventoryGrouping";

import InventoryEditForm from "../components/InventoryEditForm";

import ConsumptionForm from "../components/ConsumptionForm";
import ConsumptionResult from "../components/ConsumptionResult";

import { Link, useSearchParams } from "react-router";
import SfIcon from "../components/SfIcon";

import "./InventoryPage.css";

const DEFAULT_FILTERS = {
  search: "",
  location: "all",
  expiryStatus: "all",
  sortBy: "expiry_asc"
};

export default function InventoryPage() {
  const [searchParams, setSearchParams] =
    useSearchParams();
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showEmpty, setShowEmpty] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [filters, setFilters] = useState(() => ({
    ...DEFAULT_FILTERS,
    search: searchParams.get("search") ?? ""
  }));
  const [viewMode, setViewMode] = useState("products");
  const [editingBatch, setEditingBatch] = useState(null);
  const [updateMessage, setUpdateMessage] = useState("");
  const [consumptionSelection, setConsumptionSelection] = useState(null);
  const [consumptionResult, setConsumptionResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadInventory() {
      setLoading(true);
      setError("");

      try {
        const data = await getInventory({
          signal: controller.signal
        });

        if (!Array.isArray(data)) {
          throw new Error(
            "Formato della risposta inventario non valido."
          );
        }

        if (!controller.signal.aborted) {
          setBatches(data);
        }

      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error.message);
          setBatches([]);
        }

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadInventory();

    return () => {
      controller.abort();
    };

  }, [refreshVersion]);

  function refreshInventory() {
    setRefreshVersion(previous => previous + 1);
  }

  function handleEditBatch(batch) {
    setUpdateMessage("");
    setEditingBatch(batch);
  }

  function handleCancelEdit() {
    setEditingBatch(null);
  }

  function handleBatchUpdated() {
    setEditingBatch(null);

    setUpdateMessage(
      "Lotto aggiornato correttamente."
    );

    refreshInventory();
  }


  function handleConsumeBatch(batch) {
    setConsumptionResult(null);
    setUpdateMessage("");

    setConsumptionSelection({
      mode: "manual",
      item: batch
    });
  }

  function handleConsumeProduct(group) {
    setConsumptionResult(null);
    setUpdateMessage("");

    setConsumptionSelection({
      mode: "fefo",
      item: group
    });
  }

  function handleCancelConsumption() {
    setConsumptionSelection(null);
  }

  function handleConsumptionSaved(result, mode) {
    setConsumptionSelection(null);

    setConsumptionResult({
      result,
      mode
    });

    refreshInventory();
  }


  const activeBatches = batches.filter(
    batch => Number(batch.quantity_remaining) > 0
  );

  const emptyBatches = batches.filter(
    batch => Number(batch.quantity_remaining) <= 0
  );

  const visibleBatches = filterInventory(batches, {
    ...filters,
    showEmpty
  });

  const visibleProducts = groupInventory(visibleBatches);

  function resetFilters() {

    setFilters({ ...DEFAULT_FILTERS });
    setShowEmpty(false);

    const params = new URLSearchParams(searchParams);

    params.delete("search");

    setSearchParams(params, {
      replace: true
    });

  }
  const operationInProgress = Boolean(editingBatch || consumptionSelection);

  return (
    <section className="inventory-page">

      <div className="inventory-page-header">
        <div><h2>Inventario</h2><p>Gestisci le tue scorte e i consumi.</p></div>
        <div className="inventory-header-actions">
          <Link className="inventory-add-link" to="/scanner"><SfIcon name="scan" size={18}/> Aggiungi</Link>

        <button
          type="button"
          onClick={refreshInventory}
          disabled={loading || operationInProgress}
        >
          <SfIcon name="refresh" size={18}/>
          {loading ? "Caricamento..." : "Aggiorna"}
        </button>
        </div>
      </div>


      {updateMessage && (
        <p className="inventory-update-success" role="status">
          {updateMessage}
        </p>
      )}

      {editingBatch && (
        <InventoryEditForm
          key={editingBatch.batch_id}
          batch={editingBatch}
          onSaved={handleBatchUpdated}
          onCancel={handleCancelEdit}
        />
      )}

      {consumptionSelection && (
        <ConsumptionForm
          key={
            consumptionSelection.mode === "fefo"
              ? `fefo-${consumptionSelection.item.product_id}`
              : `manual-${consumptionSelection.item.batch_id}`
          }
          selection={consumptionSelection}
          batches={batches}
          onSaved={handleConsumptionSaved}
          onCancel={handleCancelConsumption}
        />
      )}

      {consumptionResult && (
        <ConsumptionResult
          result={consumptionResult.result}
          mode={consumptionResult.mode}
          onClose={() => setConsumptionResult(null)}
        />
      )}



      {!loading && !error && (
        <>
          <div className="inventory-overview">

            <div className="inventory-stat">
              <span>Lotti totali</span>
              <strong>{batches.length}</strong>
            </div>

            <div className="inventory-stat">
              <span>Lotti attivi</span>
              <strong>{activeBatches.length}</strong>
            </div>

            <div className="inventory-stat">
              <span>Lotti esauriti</span>
              <strong>{emptyBatches.length}</strong>
            </div>

          </div>

          <InventoryFilters
            filters={filters}
            onChange={setFilters}
            onReset={resetFilters}
          />

          
          <div className="inventory-view-selector">

            <button
              type="button"
              className={viewMode === "products" ? "active" : ""}
              aria-pressed={viewMode === "products"}
              onClick={() => setViewMode("products")}
            >
              Per prodotto
            </button>

            <button
              type="button"
              className={viewMode === "batches" ? "active" : ""}
              aria-pressed={viewMode === "batches"}
              onClick={() => setViewMode("batches")}
            >
              Per lotto
            </button>

          </div>

          <p className="inventory-results" role="status">
            Risultati: {visibleProducts.length} prodotti /{" "}
            {visibleBatches.length} di {batches.length} lotti
          </p>


          <label className="inventory-show-empty">
            <input
              type="checkbox"
              checked={showEmpty}
              onChange={event =>
                setShowEmpty(event.target.checked)
              }
            />

            Mostra anche i lotti esauriti
          </label>
        </>
      )}

      {loading && (
        <p>Caricamento inventario...</p>
      )}

      {error && (
        <p className="inventory-error" role="alert">
          Errore: {error}
        </p>
      )}

      
      {!loading && !error && visibleBatches.length === 0 && (
        <div className="inventory-empty-state">
          <SfIcon name="box" size={32}/>
          <h3>{batches.length === 0 ? "Inventario vuoto" : "Nessun lotto corrispondente"}</h3>
          <p>{batches.length === 0 ? "Aggiungi il tuo primo alimento." : "Modifica i filtri o mostra i lotti esauriti."}</p>
          {batches.length === 0 ? <Link className="inventory-add-link" to="/scanner">Aggiungi un alimento</Link> : <button type="button" onClick={resetFilters}>Ripristina filtri</button>}
        </div>
      )}

      {!loading && !error && (

        viewMode === "products" ? (

          <div className="inventory-product-grid">

            {visibleProducts.map(group => (
              <InventoryProductCard
                key={group.key}
                group={group}
                onEdit={
                  operationInProgress
                    ? undefined
                    : handleEditBatch
                }
                onConsumeBatch={
                  operationInProgress
                    ? undefined
                    : handleConsumeBatch
                }
                onConsumeProduct={
                  operationInProgress
                    ? undefined
                    : handleConsumeProduct
                }
              />
            ))}

          </div>

        ) : (

          <div className="inventory-batch-grid">

            {visibleBatches.map(batch => (
              <InventoryBatchCard
                key={batch.batch_id}
                batch={batch}
                onEdit={
                  operationInProgress
                    ? undefined
                    : handleEditBatch
                }
                onConsume={
                  operationInProgress
                    ? undefined
                    : handleConsumeBatch
                }
              />
            ))}

          </div>

        )

      )}


    </section>
  );
}
