
export default function UnknownBarcodeCard({
  barcode
}) {

  return (

    <section
      className="unknown-barcode-card"
      role="status"
    >

      <h3>Prodotto non riconosciuto</h3>

      <p>
        Il prodotto non è ancora presente
        nel catalogo locale di SmartFridge.
      </p>

      <div className="unknown-barcode-value">

        <span>Barcode rilevato</span>

        <strong>{barcode}</strong>

      </div>

      <p>
        Nessun prodotto o lotto è stato
        aggiunto all'inventario.
      </p>

    </section>

  );
}
