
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
  formatNutritionDate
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
          <h2>La tua cucina, sotto controllo.</h2>
          <p>Inventario, scadenze e nutrizione in un unico posto.</p>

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

      <div className="dashboard-bento">
        <div className="bento-quick"><QuickActions /></div>
        {!loading && !error && inventory && (
          <div className="bento-inventory"><InventoryOverview inventory={inventory} /></div>
        )}
        <div className="bento-alerts"><AlertsOverview /></div>
        <div className="bento-expiry">
          <ExpiryOverview warningDays={warningDays}
            onWarningDaysChange={handleWarningDaysChange} refreshVersion={refreshVersion} />
        </div>
        <div className="bento-recommendations">
          <Recommendations warningDays={warningDays} refreshVersion={refreshVersion} />
        </div>
        {!loading && !error && inventory && (
          <div className="bento-locations">
            <LocationOverview locations={inventory.locations} totalBatches={inventory.total_batches} />
          </div>
        )}
        <div className="bento-nutrition"><DailyNutrition refreshVersion={refreshVersion} /></div>
      </div>

    </section>
  );
}
