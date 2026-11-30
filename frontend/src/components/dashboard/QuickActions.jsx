
import { Link } from "react-router";

const actions = [
  {
    path: "/scanner",
    icon: "📷",
    title: "Scansiona prodotto",
    description: "Aggiungi un prodotto all'inventario"
  },
  {
    path: "/inventory",
    icon: "📦",
    title: "Apri inventario",
    description: "Gestisci prodotti, lotti e consumi"
  },
  {
    path: "/consumptions",
    icon: "🍽️",
    title: "Visualizza consumi",
    description: "Consulta cronologia e nutrizione"
  }
];

export default function QuickActions() {

  return (
    <section className="dashboard-section">

      <h2>Azioni rapide</h2>

      <div className="dashboard-actions-grid">

        {actions.map(action => (

          <Link
            key={action.path}
            to={action.path}
            className="dashboard-action"
          >

            <span
              className="dashboard-action-icon"
              aria-hidden="true"
            >
              {action.icon}
            </span>

            <strong>{action.title}</strong>

            <small>{action.description}</small>

          </Link>

        ))}

      </div>

    </section>
  );
}
