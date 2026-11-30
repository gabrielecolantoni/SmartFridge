
import {
  formatNutritionNumber
} from "../../utils/nutritionUtils";

const unitLabels = {
  g: "Quantità in grammi",
  ml: "Quantità in millilitri",
  pcs: "Quantità in pezzi"
};

const displayUnits = {
  g: "g",
  ml: "ml",
  pcs: "pz"
};

export default function InventoryOverview({
  inventory
}) {

  const quantities =
    inventory.quantities_by_unit ??
    inventory.quantity_by_unit ??
    {};

  return (
    <section className="dashboard-section">

      <h2>Panoramica inventario</h2>

      <div className="dashboard-metric-grid">

        <div className="dashboard-metric">

          <span>Prodotti disponibili</span>

          <strong>
            {formatNutritionNumber(
              inventory.total_products
            )}
          </strong>

        </div>

        <div className="dashboard-metric">

          <span>Lotti disponibili</span>

          <strong>
            {formatNutritionNumber(
              inventory.total_batches
            )}
          </strong>

        </div>

        {Object.entries(quantities).map(
          ([unit, quantity]) => (

            <div
              className="dashboard-metric"
              key={unit}
            >

              <span>
                {unitLabels[unit] ??
                  `Quantità in ${unit}`}
              </span>

              <strong>
                {formatNutritionNumber(quantity)}
                {" "}
                {displayUnits[unit] ?? unit}
              </strong>

            </div>

          )
        )}

      </div>

    </section>
  );
}
