
import { useState } from "react";
import {
  useLocation,
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router";

import Navbar from "./components/Navbar";

import DashboardPage from "./pages/DashboardPage";
import ScannerPage from "./pages/ScannerPage";
import CatalogPage from "./pages/CatalogPage";
import InventoryPage from "./pages/InventoryPage";
import ConsumptionsPage from "./pages/ConsumptionsPage";
import SettingsPage from "./pages/SettingsPage";
import AlertsPage from "./pages/AlertsPage";

import { AlertsProvider } from "./context/AlertsContext";

import "./App.css";
import "./styles/design-system.css";

const THEME_KEY = "smartfridge_dashboard_theme";
function readTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return ["dark", "light", "system"].includes(value) ? value : "dark";
  } catch { return "dark"; }
}
function AppShell() {
  const dashboard = useLocation().pathname === "/";
  const [theme, setTheme] = useState(readTheme);
  function changeTheme(value) {
    setTheme(value);
    try { localStorage.setItem(THEME_KEY, value); } catch { /* preference is session-only */ }
  }
  return (
    <div className="app sf-app" data-theme={dashboard ? theme : "dark"}>
      <Navbar dashboard={dashboard} theme={theme} onThemeChange={changeTheme} />
      <main className="sf-main">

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
                element={<CatalogPage />}
              />

              <Route
                path="/inventory"
                element={<InventoryPage />}
              />

              <Route
                path="/consumptions"
                element={<ConsumptionsPage />}
              />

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
