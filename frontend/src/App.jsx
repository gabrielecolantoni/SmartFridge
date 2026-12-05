
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  useLocation,
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router";

import "./App.css";
import Navbar from "./components/Navbar";
import PwaStatus from "./components/PwaStatus";

import DashboardPage from "./pages/DashboardPage";
import RouteErrorBoundary from "./components/RouteErrorBoundary";
import "./pages/ScannerPage.css";
import InventoryPage from "./pages/InventoryPage";
import ConsumptionsPage from "./pages/ConsumptionsPage";
import SettingsPage from "./pages/SettingsPage";
import AlertsPage from "./pages/AlertsPage";

import { AlertsProvider } from "./context/AlertsContext";

import "./styles/design-system.css";

const ScannerPage = lazy(() => import("./pages/ScannerPage"));
const AssistantPage = lazy(() => import("./pages/AssistantPage"));
const ShoppingPage = lazy(() => import("./pages/ShoppingPage"));
const PAGE_TITLES = { "/": "Home", "/scanner": "Scanner", "/inventory": "Inventario", "/consumptions": "Consumi", "/catalog": "Catalogo", "/alerts": "Notifiche", "/settings": "Impostazioni", "/assistant": "Assistente AI", "/shopping": "Lista della spesa" };

const THEME_KEY = "smartfridge_dashboard_theme";
function readTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return ["dark", "light", "system"].includes(value) ? value : "dark";
  } catch { return "dark"; }
}
function AppShell() {
  const { pathname } = useLocation();
  const dashboard = pathname === "/";
  const mainRef = useRef(null);
  const previousPath = useRef(pathname);
  useEffect(() => {
    document.title = (PAGE_TITLES[pathname] || "Home") + " · SmartFridge";
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      window.scrollTo(0, 0);
      mainRef.current?.focus({ preventScroll: true });
    }
  }, [pathname]);
  const [theme, setTheme] = useState(readTheme);
  function changeTheme(value) {
    setTheme(value);
    try { localStorage.setItem(THEME_KEY, value); } catch { /* preference is session-only */ }
  }
  return (
    <div className="app sf-app" data-theme={theme}>
      <a className="sf-skip-link" href="#sf-content" onClick={event => {
        event.preventDefault();
        mainRef.current?.focus();
        mainRef.current?.scrollIntoView({ block: "start" });
      }}>Vai al contenuto</a>
      <Navbar dashboard={dashboard} theme={theme} onThemeChange={changeTheme} />
      <main id="sf-content" className="sf-main" ref={mainRef} tabIndex={-1} aria-label={PAGE_TITLES[pathname] || "Contenuto"}>
        <PwaStatus showSettings={pathname === "/settings"} />
        <RouteErrorBoundary key={pathname}>
          <Suspense fallback={<p className="sf-route-status" role="status">Caricamento pagina...</p>}>

            <Routes>

              <Route
                path="/"
                element={<DashboardPage />}
              />

              <Route
                path="/scanner"
                element={<ScannerPage />}
              />

              <Route
                path="/catalog"
                element={<Navigate to="/inventory?scope=all" replace />}
              />

              <Route
                path="/inventory"
                element={<InventoryPage />}
              />

              <Route
                path="/consumptions"
                element={<ConsumptionsPage />}
              />

              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/shopping" element={<ShoppingPage />} />

              <Route
                path="/alerts"
                element={<AlertsPage />}
              />

              <Route
                path="/settings"
                element={<SettingsPage theme={theme} onThemeChange={changeTheme} />}
              />

              <Route
                path="*"
                element={<Navigate to="/" replace />}
              />

            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AlertsProvider><AppShell /></AlertsProvider>
    </BrowserRouter>
  );
}
