
import { useEffect, useState } from "react";

import { Link } from "react-router";

import {
  getPriorityRecommendations,
  getProductRecommendations,
  getActionRecommendations
} from "../../services/recommendations";

import {
  normalizePriorityResponse,
  normalizeProductResponse,
  normalizeActionResponse,
  sortRecommendations
} from "../../utils/recommendationUtils";

import {
  formatNutritionNumber
} from "../../utils/nutritionUtils";

import RecommendationProductCard
  from "./RecommendationProductCard";

import RecommendationActionCard
  from "./RecommendationActionCard";

import ExpiryBatchCard from "./ExpiryBatchCard";

const views = [
  { value: "products", label: "Per prodotto" },
  { value: "batches", label: "Per lotto" },
  { value: "actions", label: "Azioni" }
];

export default function Recommendations({
  warningDays = 7,
  refreshVersion = 0
}) {

  const [view, setView] = useState("products");

  const [requestState, setRequestState] =
    useState({
      key: null,
      data: {},
      errors: {},
      loading: true
    });

  const requestKey =
    `${warningDays}:${refreshVersion}`;

  const current =
    requestState.key === requestKey;

  const loading =
    !current || requestState.loading;

  const data = current
    ? requestState.data
    : {};

  const errors = current
    ? requestState.errors
    : {};

  useEffect(() => {

    const controller = new AbortController();

    async function loadRecommendations() {

      setRequestState({
        key: requestKey,
        data: {},
        errors: {},
        loading: true
      });

      const options = {
        signal: controller.signal
      };

      const results = await Promise.allSettled([

        getProductRecommendations(
          warningDays,
          options
        ).then(normalizeProductResponse),

        getPriorityRecommendations(
          warningDays,
          options
        ).then(normalizePriorityResponse),

        getActionRecommendations(
          warningDays,
          options
        ).then(normalizeActionResponse)

      ]);

      if (controller.signal.aborted) {
        return;
      }

      const keys = [
        "products",
        "batches",
        "actions"
      ];

      const nextData = {};
      const nextErrors = {};

      results.forEach((result, index) => {

        const key = keys[index];

        if (result.status === "fulfilled") {

          nextData[key] = result.value;

        } else {

          nextErrors[key] =
            result.reason?.message ??
            "Errore sconosciuto";

        }

      });

      setRequestState({
        key: requestKey,
        data: nextData,
        errors: nextErrors,
        loading: false
      });

    }

    loadRecommendations();

    return () => controller.abort();

  }, [warningDays, requestKey]);

  const products = sortRecommendations(
    (data.products?.products ?? []).filter(
      product => Number(product.priority_quantity) > 0
    )
  );

  const batches = sortRecommendations(
    (data.batches?.recommendations ?? []).filter(
      batch =>
        batch.priority !== "expired" &&
        !(
          batch.days_remaining != null &&
          Number(batch.days_remaining) < 0
        )
    )
  );

  const actions = sortRecommendations(
    (data.actions?.actions ?? []).filter(
      item =>
        item.priority !== "expired" &&
        !(
          item.days_remaining != null &&
          Number(item.days_remaining) < 0
        )
    )
  );

  const expiredBatches = sortRecommendations(
    data.batches?.expired_to_review ?? []
  );

  const visibleItems =
    view === "products"
      ? products
      : view === "batches"
        ? batches
        : actions;

  return (
    <section className="dashboard-section">

      <h2>Raccomandazioni di consumo</h2>

      <p>
        Soglia di preavviso: {warningDays} giorni
      </p>

      {loading && (
        <p role="status">
          Caricamento raccomandazioni...
        </p>
      )}

      {!loading && (

        <>

          <div className="dashboard-metric-grid">

            <div className="dashboard-metric">

              <span>Prodotti prioritari</span>

              <strong>
                {data.products
                  ? new Set(
                      products.map(p => p.product_id)
                    ).size
                  : "N/D"}
              </strong>

            </div>

            <div className="dashboard-metric">

              <span>Lotti prioritari</span>

              <strong>
                {data.batches
                  ? batches.length
                  : "N/D"}
              </strong>

            </div>

            <div className="dashboard-metric">

              <span>Azioni raccomandate</span>

              <strong>
                {formatNutritionNumber(
                  data.actions?.action_count
                )}
              </strong>

            </div>

            <div className="dashboard-metric">

              <span>Lotti scaduti da verificare</span>

              <strong className="recommendation-expired">
                {data.batches
                  ? expiredBatches.length
                  : "N/D"}
              </strong>

            </div>

          </div>

          <div className="recommendation-views">

            {views.map(item => (
              <button
                type="button"
                key={item.value}
                className={
                  view === item.value
                    ? "active"
                    : ""
                }
                aria-pressed={view === item.value}
                onClick={() => setView(item.value)}
              >
                {item.label}
              </button>
            ))}

          </div>

          {errors[view] ? (

            <p className="dashboard-error" role="alert">
              Impossibile recuperare le raccomandazioni:
              {" "}{errors[view]}
            </p>

          ) : (

            <>

              <h3>Da utilizzare prima</h3>

              {visibleItems.length === 0 && (
                <p>
                  Nessuna raccomandazione
                  nel periodo selezionato.
                </p>
              )}

              <div className="recommendation-grid">

                {view === "products" && (
                  products.map(product => (
                    <RecommendationProductCard
                      key={`${product.product_id}-${product.unit}`}
                      product={product}
                    />
                  ))
                )}

                {view === "batches" && (
                  batches.map(batch => (
                    <ExpiryBatchCard
                      key={batch.batch_id}
                      batch={{
                        ...batch,
                        status:
                          Number(batch.days_remaining) === 0
                            ? "expiring_today"
                            : "expiring_soon"
                      }}
                    />
                  ))
                )}

                {view === "actions" && (
                  actions.map(item => (
                    <RecommendationActionCard
                      key={`${item.batch_id}-${item.action}`}
                      item={item}
                    />
                  ))
                )}

              </div>

            </>

          )}

          <h3>Prodotti scaduti da verificare</h3>

          {errors.batches ? (

            <p className="dashboard-error" role="alert">
              Elenco dei lotti scaduti non disponibile.
            </p>

          ) : expiredBatches.length === 0 ? (

            <p>Nessun lotto scaduto da verificare.</p>

          ) : (

            <div className="recommendation-grid">

              {expiredBatches.map(batch => (
                <ExpiryBatchCard
                  key={batch.batch_id}
                  batch={{
                    ...batch,
                    status: "expired"
                  }}
                />
              ))}

            </div>

          )}

          <Link
            to="/inventory"
            className="expiry-inventory-link"
          >
            Apri inventario completo
          </Link>

        </>

      )}

      <p className="recommendation-note">
        Le raccomandazioni sono basate sulle date
        registrate nell'inventario e non garantiscono
        l'idoneità degli alimenti al consumo.
      </p>

    </section>
  );
}
