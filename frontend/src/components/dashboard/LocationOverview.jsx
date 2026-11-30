
import {
  formatNutritionNumber
} from "../../utils/nutritionUtils";

import SfIcon from "../SfIcon";

function getLocationIcon(location) {
  switch (location.toLowerCase()) {

    case "frigo":
      return "fridge";

    case "dispensa":
      return "box";

    case "freezer":
    case "congelatore":
      return "snow";

    default:
      return "pin";
  }
}

export default function LocationOverview({
  locations,
  totalBatches
}) {

  const entries = Object.entries(
    locations ?? {}
  ).sort(([a], [b]) =>
    a.localeCompare(b, "it")
  );

  return (
    <section className="dashboard-section">

      <h2>Posizioni di conservazione</h2>

      {entries.length === 0 && (
        <p>
          Nessun lotto disponibile
          nelle posizioni di conservazione.
        </p>
      )}

      <div className="dashboard-location-grid">

        {entries.map(([location, data]) => {

          const quantities =
            data.quantities_by_unit ??
            data.quantity_by_unit ??
            {};

          const percentage =
            Number(totalBatches) > 0
              ? Number(data.batches) /
                Number(totalBatches) * 100
              : 0;

          const progress = Math.min(
            100,
            Math.max(0, percentage)
          );

          return (
            <article
              className="dashboard-location-card"
              key={location}
            >

              <div className="dashboard-location-header">

                <span aria-hidden="true">
                  <SfIcon name={getLocationIcon(location)} size={23}/>
                </span>

                <h3>{location}</h3>

              </div>

              <div className="dashboard-location-counts">

                <div>
                  <span>Prodotti</span>
                  <strong>{data.products}</strong>
                </div>

                <div>
                  <span>Lotti</span>
                  <strong>{data.batches}</strong>
                </div>

              </div>

              <h4>Quantità disponibili</h4>

              <div className="dashboard-location-quantities">

                {Object.entries(quantities).map(
                  ([unit, quantity]) => (

                    <div
                      key={unit}
                      className="dashboard-location-quantity"
                    >

                      <span>
                        {unit === "pcs" ? "Pezzi" : unit}
                      </span>

                      <strong>
                        {formatNutritionNumber(quantity)}
                        {" "}
                        {unit === "pcs" ? "pz" : unit}
                      </strong>

                    </div>

                  )
                )}

                {Object.keys(quantities).length === 0 && (
                  <p>Nessuna quantità disponibile.</p>
                )}

              </div>

              <div
                className="dashboard-progress"
                role="progressbar"
                aria-label={`Percentuale lotti in ${location}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
              >

                <div
                  className="dashboard-progress-fill"
                  style={{
                    width: `${progress}%`
                  }}
                />

              </div>

              <small>
                {formatNutritionNumber(percentage)}%
                dei lotti dell'inventario
              </small>

            </article>
          );
        })}

      </div>

    </section>
  );
}
