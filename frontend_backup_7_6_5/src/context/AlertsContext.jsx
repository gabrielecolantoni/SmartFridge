
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState
} from "react";

import { useLocation } from "react-router";

import {
  getAlerts,
  markAlertAsRead,
  refreshAlerts
} from "../services/alerts";

const AlertsContext = createContext(null);

// Manteniamo la soglia del processo automatico
// già configurato nel backend.
const ALERT_WARNING_DAYS = 7;

export function AlertsProvider({ children }) {

  const { pathname } = useLocation();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");

  const [refreshVersion, setRefreshVersion] =
    useState(0);

  const actionRef = useRef(false);

  useEffect(() => {

    const controller = new AbortController();

    async function loadAlerts() {

      setLoading(true);
      setError("");

      try {

        const result = await getAlerts({
          signal: controller.signal
        });

        if (
          !result ||
          !Array.isArray(result.alerts) ||
          result.unread_active == null
        ) {
          throw new Error(
            "Formato della risposta alert non valido."
          );
        }

        if (!controller.signal.aborted) {
          setData(result);
        }

      } catch (error) {

        if (!controller.signal.aborted) {
          setError(error.message);
          setData(null);
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }

      }
    }

    loadAlerts();

    return () => controller.abort();

  }, [pathname, refreshVersion]);

  function reloadAlerts() {
    setLoading(true);

    setRefreshVersion(
      previous => previous + 1
    );
  }

  async function executeAction(action, successMessage) {

    if (actionRef.current || loading) {
      return;
    }

    actionRef.current = true;

    setBusy(true);
    setActionError("");
    setMessage("");

    try {

      await action();

      setMessage(successMessage);

    } catch (error) {

      setActionError(
        `${error.message}. Verifica lo stato aggiornato.`
      );

    } finally {

      reloadAlerts();

      actionRef.current = false;
      setBusy(false);

    }
  }

  const alerts = data?.alerts ?? [];

  const activeAlerts = alerts.filter(
    alert => alert.is_active === true
  );

  const resolvedAlerts = alerts.filter(
    alert => alert.is_active === false
  );

  const unreadAlerts = activeAlerts.filter(
    alert => alert.is_read === false
  );

  function markAsRead(alertId) {

    return executeAction(
      () => markAlertAsRead(alertId),
      "Notifica segnata come letta."
    );

  }

  function markAllAsRead() {

    const ids = unreadAlerts.map(
      alert => alert.id
    );

    if (ids.length === 0) return;

    return executeAction(

      async () => {

        const failed = [];

        for (const id of ids) {

          try {
            await markAlertAsRead(id);

          } catch (error) {
            failed.push(id);
          }

        }

        if (failed.length > 0) {
          throw new Error(
            `${failed.length} notifiche non aggiornate`
          );
        }

      },

      "Tutte le notifiche attive sono state lette."

    );
  }

  function regenerateAlerts() {

    return executeAction(

      () => refreshAlerts(ALERT_WARNING_DAYS),

      "Elaborazione notifiche completata."

    );
  }

  const value = {
    alerts,
    activeAlerts,
    resolvedAlerts,
    unreadAlerts,

    unreadCount: data?.unread_active ?? null,

    loading,
    busy,
    error,
    actionError,
    message,

    reloadAlerts,
    markAsRead,
    markAllAsRead,
    regenerateAlerts
  };

  return (
    <AlertsContext.Provider value={value}>
      {children}
    </AlertsContext.Provider>
  );
}

export function useAlerts() {

  const context = useContext(AlertsContext);

  if (!context) {
    throw new Error(
      "useAlerts deve essere utilizzato dentro AlertsProvider."
    );
  }

  return context;
}
