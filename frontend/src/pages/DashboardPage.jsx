
import { useEffect, useState } from "react";

import {
  getInventoryDashboard
} from "../services/dashboard";

import InventoryOverview
  from "../components/dashboard/InventoryOverview";

import LocationOverview
  from "../components/dashboard/LocationOverview";

import QuickActions
  from "../components/dashboard/QuickActions";

import {
  formatNutritionDate, formatNutritionNumber
} from "../utils/nutritionUtils";

import ExpiryOverview
  from "../components/dashboard/ExpiryOverview";

import {
  getWarningDays,
  saveWarningDays
} from "../utils/expirySettings";

import AlertsOverview
  from "../components/dashboard/AlertsOverview";

import { useAlerts }
  from "../context/AlertsContext";

import Recommendations
  from "../components/dashboard/Recommendations";

import DailyNutrition
  from "../components/dashboard/DailyNutrition";

import SfIcon from "../components/SfIcon";
import DashboardWidget from "../components/dashboard/DashboardWidget";
import "./DashboardPage.css";

function validateDashboard(data) {

  if (
    !data ||
    typeof data !== "object" ||
    data.total_products == null ||
    data.total_batches == null ||
    !data.locations ||
    typeof data.locations !== "object" ||
    Array.isArray(data.locations)
  ) {

    throw new Error(
      "Formato della risposta Dashboard non valido."
    );

  }

  return data;
}

export default function DashboardPage() {

  const [inventory, setInventory] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [refreshVersion, setRefreshVersion] =
    useState(0);

  const [lastUpdated, setLastUpdated] =
    useState(null);

  const [warningDays, setWarningDays] =
    useState(() => getWarningDays());

  const { reloadAlerts, busy: alertsBusy } =
    useAlerts();

  useEffect(() => {

    const controller = new AbortController();

    async function loadDashboard() {

      setLoading(true);
      setError("");

      try {

        const data = await getInventoryDashboard(
          warningDays,
          {
            signal: controller.signal
          }
        );

        const validatedData =
          validateDashboard(data);

        if (!controller.signal.aborted) {

          setInventory(validatedData);

          setLastUpdated(new Date());

        }

      } catch (error) {

        if (!controller.signal.aborted) {

          setError(error.message);

        }

      } finally {

        if (!controller.signal.aborted) {

          setLoading(false);

        }

      }
    }

    loadDashboard();

    return () => controller.abort();

  }, [refreshVersion, warningDays]);

  function refreshDashboard() {

    setLoading(true);

    setRefreshVersion(
      previous => previous + 1
    );

    reloadAlerts();
  }

  function handleWarningDaysChange(days) {
    setWarningDays(days);
    saveWarningDays(days);
  }

  return (
    <section className="dashboard-page">

      <div className="dashboard-header">

        <div>

          <span className="dashboard-eyebrow">LA TUA DISPENSA DIGITALE</span>
          <h2><span className="dashboard-desktop-title">La tua cucina, sotto controllo.</span><span className="dashboard-mobile-title">Panoramica</span></h2>
          <p className="dashboard-intro">Inventario, scadenze e nutrizione in un unico posto.</p>

          {inventory?.today && (
            <p>
              Situazione al{" "}
              {formatNutritionDate(inventory.today)}
            </p>
          )}

        </div>

        <button
          type="button"
          onClick={refreshDashboard}
          disabled={loading || alertsBusy}
        >

          <SfIcon name="refresh" size={18}/>
          {loading
            ? "Aggiornamento..."
            : "Aggiorna"}

        </button>

      </div>

      {lastUpdated && !error && (
        <p className="dashboard-last-update">

          Ultimo aggiornamento:{" "}

          {lastUpdated.toLocaleTimeString(
            "it-IT",
            {
              timeZone: "Europe/Rome",
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit"
            }
          )}

        </p>
      )}

      {loading && (
        <p role="status">
          Caricamento Dashboard...
        </p>
      )}

      {error && (
        <p
          className="dashboard-error"
          role="alert"
        >
          Impossibile aggiornare la Dashboard:
          {" "}{error}
        </p>
      )}

      {!loading && !error && inventory && (
        <section className="dashboard-mobile-summary" aria-label="Riepilogo inventario e scadenze">
          <h3>In breve</h3>
          <div className="dashboard-compact-grid">
            {[
              ["Prodotti", inventory.total_products, ""],
              ["Lotti attivi", inventory.total_batches, ""],
              ["Scaduti da verificare", inventory.expiry_counts?.expired, "danger"],
              ["Scadono oggi", inventory.expiry_counts?.expiring_today, "warning"],
              [`Entro ${warningDays} giorni (da domani)`, inventory.expiry_counts?.expiring_soon, "warning"]
            ].map(([label, value, tone]) => (
              <div className={"dashboard-compact-metric " + tone} key={label}>
                <span>{label}</span>
                <strong>{formatNutritionNumber(value)}</strong>
              </div>
            ))}
          </div>
        </section>
      )}

      <h3 className="dashboard-mobile-details-heading">Approfondimenti</h3>
      <div className="dashboard-bento">
        <div className="bento-quick"><QuickActions /></div>
        {!loading && !error && inventory && (
          <DashboardWidget className="bento-inventory" title="Inventario">
            <InventoryOverview inventory={inventory} />
          </DashboardWidget>
        )}
        <DashboardWidget className="bento-alerts" title="Notifiche">
          <AlertsOverview />
        </DashboardWidget>
        <DashboardWidget className="bento-expiry" title="Scadenze e soglia di avviso">
          <ExpiryOverview warningDays={warningDays}
            onWarningDaysChange={handleWarningDaysChange} refreshVersion={refreshVersion} />
        </DashboardWidget>
        <DashboardWidget className="bento-recommendations" title="Da utilizzare prima">
          <Recommendations warningDays={warningDays} refreshVersion={refreshVersion} />
        </DashboardWidget>
        {!loading && !error && inventory && (
          <DashboardWidget className="bento-locations" title="Frigo e dispensa">
            <LocationOverview locations={inventory.locations} totalBatches={inventory.total_batches} />
          </DashboardWidget>
        )}
        <DashboardWidget className="bento-nutrition" title="Nutrizione e andamento settimanale">
          <DailyNutrition refreshVersion={refreshVersion} />
        </DashboardWidget>
      </div>

    </section>
  );
}
