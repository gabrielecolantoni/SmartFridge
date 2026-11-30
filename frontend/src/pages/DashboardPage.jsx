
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

          <h2>Dashboard</h2>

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

        <>

          <InventoryOverview
            inventory={inventory}
          />

          <LocationOverview
            locations={inventory.locations}
            totalBatches={inventory.total_batches}
          />

        </>

      )}

      <ExpiryOverview
        warningDays={warningDays}
        onWarningDaysChange={handleWarningDaysChange}
        refreshVersion={refreshVersion}
      />

      <AlertsOverview />

      <Recommendations
        warningDays={warningDays}
        refreshVersion={refreshVersion}
      />

      <DailyNutrition
        refreshVersion={refreshVersion}
      />

      <QuickActions />

    </section>
  );
}
