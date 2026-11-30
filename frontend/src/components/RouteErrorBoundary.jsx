import { Component } from "react";

export default class RouteErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error, info) { console.error("SmartFridge page error", error, info); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <section className="panel sf-route-error">
      <h2>Impossibile aprire la pagina</h2>
      <p role="alert">Si è verificato un errore. Puoi cambiare pagina dalla navigazione o ricaricare l'app. Se stavi salvando, verifica prima lo stato dei dati.</p>
      <button type="button" className="primary" onClick={() => window.location.reload()}>Ricarica SmartFridge</button>
    </section>;
  }
}
