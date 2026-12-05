import { NavLink } from "react-router";
import { useAlerts } from "../context/AlertsContext";
import SfIcon from "./SfIcon";
import "./Navbar.css";

const items = [
  { path: "/", label: "Home", icon: "home", end: true },
  { path: "/inventory", label: "Inventario", icon: "box" },
  { path: "/scanner", label: "Scansiona", icon: "scan" },
  { path: "/consumptions", label: "Consumi", icon: "food" },
  { path: "/shopping", label: "Spesa", icon: "cart" },
  { path: "/assistant", label: "AI", icon: "bot" }
];

export default function Navbar({ dashboard, theme, onThemeChange }) {
  const { unreadCount } = useAlerts();
  return (
    <>
      <header className="sf-header">
        <NavLink to="/" end className="sf-brand">
          <span className="sf-brand-icon"><SfIcon name="fridge" size={26}/></span>
          <span><strong>SmartFridge</strong><small>Frigo &amp; dispensa</small></span>
        </NavLink>
        <div className="sf-header-actions">
          {dashboard && (
            <select className="sf-theme-select" aria-label="Tema applicazione" value={theme}
              onChange={event => onThemeChange(event.target.value)}>
              <option value="dark">Scuro</option>
              <option value="light">Chiaro</option>
              <option value="system">Sistema</option>
            </select>
          )}
          <NavLink to="/alerts" className="sf-icon-link" aria-label={unreadCount > 0 ? "Notifiche: " + unreadCount + " non lette" : "Notifiche"} title="Notifiche">
            <SfIcon name="bell"/>
            {unreadCount > 0 && <span className="navbar-alert-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
          </NavLink>
          <NavLink to="/settings" className="sf-icon-link" aria-label="Impostazioni" title="Impostazioni"><SfIcon name="settings"/></NavLink>
        </div>
      </header>
      <nav className="sf-navbar" aria-label="Navigazione principale">
        {items.map(item => (
          <NavLink key={item.path} to={item.path} end={item.end}
            className={({ isActive }) => "sf-nav-link" + (item.icon === "scan" ? " sf-nav-scan" : "") + (isActive ? " active" : "")}>
            <span className="sf-nav-icon"><SfIcon name={item.icon}/></span>
            <span className="sf-nav-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
