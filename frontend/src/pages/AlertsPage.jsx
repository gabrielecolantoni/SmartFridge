
import { useState } from "react";

import { useAlerts } from "../context/AlertsContext";

import AlertCard from "../components/alerts/AlertCard";
import SfIcon from "../components/SfIcon";

import "./AlertsPage.css";

const filters = [
  { value: "active", label: "Attive" },
  { value: "unread", label: "Non lette" },
  { value: "resolved", label: "Risolte" },
  { value: "all", label: "Tutte" }
];

const priority = {
  expired: 0,
  expiring_today: 1,
  expiring_soon: 2
};

export default function AlertsPage() {

  const [filter, setFilter] = useState("active");

  const {
    alerts,
    activeAlerts,
    resolvedAlerts,
    unreadAlerts,
    unreadCount,
    loading,
    busy,
    error,
    actionError,
    message,
    reloadAlerts,
    markAsRead,
    markAllAsRead,
    regenerateAlerts
  } = useAlerts();

  const groups = {
    active: activeAlerts,
    unread: unreadAlerts,
    resolved: resolvedAlerts,
    all: alerts
  };

  const visibleAlerts = [...groups[filter]]
    .sort((a, b) => {

      return (
        Number(b.is_active) - Number(a.is_active) ||

        (priority[a.alert_type] ?? 99) -
        (priority[b.alert_type] ?? 99) ||

        String(
          a.expiry_date ?? "9999-12-31"
        ).localeCompare(
          String(b.expiry_date ?? "9999-12-31")
        ) ||

        a.id - b.id
      );

    });

  return (
    <section className="alerts-page">

      <header className="alerts-heading"><div><h2>Centro notifiche</h2><p>Controlla le scadenze e le notifiche dei tuoi alimenti.</p></div></header>

      <div className="alerts-toolbar">

        <button
          type="button"
          onClick={reloadAlerts}
          disabled={loading || busy}
        >
          <SfIcon name="refresh" size={18}/> Aggiorna elenco
        </button>

        <button
          type="button"
          onClick={regenerateAlerts}
          disabled={loading || busy}
        >
          Ricalcola notifiche
        </button>

      </div>

      <p className="alerts-note">
        Il ricalcolo utilizza una soglia
        di preavviso di 7 giorni.
      </p>

      {loading && (
        <p role="status">
          Caricamento notifiche...
        </p>
      )}

      {busy && (
        <p role="status">
          Operazione in corso...
        </p>
      )}

      {message && (
        <p className="alerts-success" role="status">
          {message}
        </p>
      )}

      {(error || actionError) && (
        <p className="alerts-error" role="alert">
          {error || actionError}
        </p>
      )}

      {!loading && !error && (

        <>

          <div className="alerts-overview">

            <div>
              <span>Attive</span>
              <strong>{activeAlerts.length}</strong>
            </div>

            <div>
              <span>Non lette</span>
              <strong>{unreadCount}</strong>
            </div>

            <div>
              <span>Risolte</span>
              <strong>{resolvedAlerts.length}</strong>
            </div>

          </div>

          <div className="alerts-filters">

            {filters.map(item => (

              <button
                type="button"
                key={item.value}
                className={
                  filter === item.value
                    ? "active"
                    : ""
                }
                aria-pressed={filter === item.value}
                onClick={() => setFilter(item.value)}
              >
                {item.label}
              </button>

            ))}

          </div>

          <button
            type="button"
            disabled={
              busy ||
              unreadAlerts.length === 0
            }
            onClick={markAllAsRead}
          >
            Segna tutte come lette
          </button>

          <p className="alerts-results" role="status">
            Notifiche visualizzate:{" "}
            {visibleAlerts.length}
          </p>

          {visibleAlerts.length === 0 && (
            <div className="alerts-empty"><SfIcon name="bell" size={30}/><p>Nessuna notifica in questa categoria.</p></div>
          )}

          <div className="alerts-grid">

            {visibleAlerts.map(alert => (

              <AlertCard
                key={alert.id}
                alert={alert}
                onRead={markAsRead}
                busy={busy}
              />

            ))}

          </div>

        </>

      )}

    </section>
  );
}
