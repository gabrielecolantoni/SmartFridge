
import { Link } from "react-router";

import { useAlerts } from "../../context/AlertsContext";

export default function AlertsOverview() {

  const {
    activeAlerts,
    resolvedAlerts,
    unreadCount,
    loading,
    error
  } = useAlerts();

  return (
    <section className="dashboard-section">

      <h2>Notifiche</h2>

      {loading && (
        <p>Caricamento notifiche...</p>
      )}

      {error && (
        <p className="dashboard-error">
          Impossibile recuperare le notifiche.
        </p>
      )}

      {!loading && !error && (

        <div className="dashboard-metric-grid">

          <div className="dashboard-metric">
            <span>Notifiche attive</span>
            <strong>{activeAlerts.length}</strong>
          </div>

          <div className="dashboard-metric">
            <span>Non lette</span>
            <strong>{unreadCount}</strong>
          </div>

          <div className="dashboard-metric">
            <span>Risolte</span>
            <strong>{resolvedAlerts.length}</strong>
          </div>

        </div>

      )}

      <Link
        to="/alerts"
        className="expiry-inventory-link"
      >
        Apri centro notifiche
      </Link>

    </section>
  );
}
