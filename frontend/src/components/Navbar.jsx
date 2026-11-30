
import { NavLink } from "react-router";
import { useAlerts } from "../context/AlertsContext";
import "./Navbar.css";

const menuItems = [
  { path: "/", label: "Dashboard", icon: "🏠", end: true },
  { path: "/scanner", label: "Scanner", icon: "📷" },
  { path: "/inventory", label: "Inventario", icon: "📦" },
  { path: "/catalog", label: "Catalogo", icon: "📚" },
  { path: "/consumptions", label: "Consumi", icon: "🍽️" },
  { path: "/settings", label: "Impostazioni", icon: "⚙️" }
];

export default function Navbar() {
  const { unreadCount } = useAlerts();

  return (
    <nav className="sf-navbar" aria-label="Navigazione principale">
      {menuItems.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.end}
          className={({ isActive }) =>
            `sf-nav-link ${isActive ? "active" : ""}`
          }
        >
          <span className="sf-nav-icon" aria-hidden="true">
            {item.icon}
          </span>
          <span className="sf-nav-label">{item.label}</span>
        </NavLink>
      ))}
      
      <NavLink to="/alerts">

        <span className="navbar-alert-link">

          🔔 Notifiche

          {unreadCount != null && unreadCount > 0 && (
            <span
              className="navbar-alert-count"
              aria-label={`${unreadCount} notifiche non lette`}
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}

        </span>

      </NavLink>

    </nav>
  );
}
