
const formatter = new Intl.NumberFormat("it-IT", {
  maximumFractionDigits: 2
});

function formatNumber(value) {
  if (value == null) {
    return "N/D";
  }

  return formatter.format(Number(value));
}

export default function ConsumptionResult({
  result,
  mode,
  onClose
}) {
  const isFefo = mode === "fefo";

  const nutrition = isFefo
    ? result.nutrition ?? {}
    : result;

  const quantity = isFefo
    ? result.quantity_consumed
    : result.quantity;

  return (
    <section
      className="consumption-result"
      role="status"
    >

      <h3>Consumo registrato correttamente</h3>

      {result.product && (
        <p>{result.product}</p>
      )}

      <p>
        Quantità consumata:{" "}
        <strong>
          {formatNumber(quantity)} {result.unit}
        </strong>
      </p>

      {isFefo && (
        <>
          <p>
            Lotti utilizzati: {result.batches_used}
          </p>

          <h4>Movimenti FEFO</h4>

          {(result.movements ?? []).map(
            movement => (
              <div
                key={movement.batch_id}
                className="consumption-movement"
              >
                <span>
                  Lotto #{movement.batch_id}
                </span>

                <strong>
                  {formatNumber(movement.quantity)}
                  {" "}{movement.unit}
                </strong>
              </div>
            )
          )}
        </>
      )}

      {!isFefo && (
        <p>Lotto #{result.batch_id}</p>
      )}

      <h4>Valori nutrizionali</h4>

      <div className="consumption-nutrition">

        <div>
          <span>Calorie</span>
          <strong>
            {formatNumber(nutrition.kcal)} kcal
          </strong>
        </div>

        <div>
          <span>Proteine</span>
          <strong>
            {formatNumber(nutrition.protein)} g
          </strong>
        </div>

        <div>
          <span>Carboidrati</span>
          <strong>
            {formatNumber(nutrition.carbs)} g
          </strong>
        </div>

        <div>
          <span>Grassi</span>
          <strong>
            {formatNumber(nutrition.fat)} g
          </strong>
        </div>

      </div>

      <button type="button" onClick={onClose}>
        Chiudi riepilogo
      </button>

    </section>
  );
}
