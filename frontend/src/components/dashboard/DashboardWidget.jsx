import { useId, useState } from "react";

export default function DashboardWidget({ className, title, children }) {
  const panelId = useId();
  const [expanded, setExpanded] = useState(false);
  return (
    <div className={className + " dashboard-widget" + (expanded ? " is-expanded" : "")}>
      <button type="button" className="dashboard-widget-toggle"
        aria-expanded={expanded} aria-controls={panelId}
        onClick={() => setExpanded(previous => !previous)}>
        <span>{title}</span>
        <span aria-hidden="true" className="dashboard-widget-chevron">⌄</span>
      </button>
      <div id={panelId} className="dashboard-widget-content">{children}</div>
    </div>
  );
}
