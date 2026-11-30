
import {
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

export default function App() {

  return (

    <BrowserRouter>

      <AlertsProvider>

        <div className="app">

          <header>
            <h1>SmartFridge</h1>
            <p>Fridge & Pantry Manager</p>
          </header>

          <Navbar />

          <main>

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
                element={<SettingsPage />}
              />

              <Route
                path="*"
                element={<Navigate to="/" replace />}
              />

            </Routes>

          </main>

        </div>

      </AlertsProvider>

    </BrowserRouter>

  );
}
