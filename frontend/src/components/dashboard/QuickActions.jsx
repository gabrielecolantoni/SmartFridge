
import { Link } from "react-router";
import SfIcon from "../SfIcon";

const actions = [
  {
    path: "/scanner",
    icon: "scan",
    title: "Scansiona prodotto",
    description: "Aggiungi un prodotto all'inventario"
  },
  {
    path: "/inventory",
    icon: "box",
    title: "Apri inventario",
    description: "Gestisci prodotti, lotti e consumi"
  },
  {
    path: "/consumptions",
    icon: "food",
    title: "Visualizza consumi",
    description: "Consulta cronologia e nutrizione"
  },
  {
    path: "/inventory?mode=add",
    icon: "box",
    title: "Aggiungi lotto",
    description: "Rifornisci un prodotto già registrato"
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
              <SfIcon name={action.icon} size={24} />
            </span>

            <strong>{action.title}</strong>

            <small>{action.description}</small>

          </Link>

        ))}

      </div>

    </section>
  );
}
