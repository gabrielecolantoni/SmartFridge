import { useEffect, useRef, useState } from "react";
import "./PwaStatus.css";

const installed = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

export default function PwaStatus({ showSettings }) {
  const [standalone, setStandalone] = useState(installed);
  const [prompt, setPrompt] = useState(null);
  const [waiting, setWaiting] = useState(false);
  const [workerStatus, setWorkerStatus] = useState("Verifica...");
  const [checking, setChecking] = useState(false);
  const [health, setHealth] = useState("checking");
  const registration = useRef(null);
  const healthCheck = useRef(null);

  useEffect(() => {
    let alive = true;
    const media = window.matchMedia("(display-mode: standalone)");
    const display = () => setStandalone(installed());
    const offer = event => { event.preventDefault(); setPrompt(event); };
    const accepted = () => { setPrompt(null); display(); };
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", accepted);
    media.addEventListener?.("change", display);
    let reg;
    let observed = null;
    const sync = () => {
      if (!alive || !reg) return;
      setWaiting(Boolean(reg.waiting && navigator.serviceWorker.controller));
      setWorkerStatus(reg.active ? "Service worker attivo" : reg.installing ? "Preparazione risorse..." : "In attesa di attivazione");
    };
    const observe = () => {
      observed?.removeEventListener("statechange", sync);
      observed = reg?.installing;
      observed?.addEventListener("statechange", sync);
      sync();
    };
    if (!window.isSecureContext || !("serviceWorker" in navigator)) {
      setWorkerStatus("Service worker non disponibile: verifica HTTPS e browser.");
    } else if (!import.meta.env.PROD) {
      setWorkerStatus("Service worker disabilitato in sviluppo.");
    } else {
      navigator.serviceWorker.register("/sw.js", {scope:"/",updateViaCache:"none"}).then(result => {
        if (!alive) return;
        reg = result;
        registration.current = reg;
        reg.addEventListener("updatefound", observe);
        navigator.serviceWorker.addEventListener("controllerchange", sync);
        observe();
      }).catch(error => {
        if (alive) setWorkerStatus("Registrazione non riuscita: " + error.message);
      });
    }
    return () => {
      alive=false;
      window.removeEventListener("beforeinstallprompt",offer);
      window.removeEventListener("appinstalled",accepted);
      media.removeEventListener?.("change",display);
      observed?.removeEventListener("statechange",sync);
      reg?.removeEventListener("updatefound",observe);
      navigator.serviceWorker?.removeEventListener("controllerchange",sync);
      registration.current=null;
    };
  }, []);

  useEffect(() => {
    let alive=true, controller=null;
    async function probe() {
      if (document.visibilityState === "hidden") return;
      controller?.abort();
      const request = new AbortController();
      controller=request;
      if (!navigator.onLine) { setHealth("offline"); return; }
      const timer=setTimeout(()=>request.abort(),5000);
      try {
        const response=await fetch("/api/health",{cache:"no-store",signal:request.signal});
        const data=response.ok ? await response.json() : null;
        if(alive && controller===request) setHealth(data?.status==="ok"?"online":"unreachable");
      } catch {
        if(alive && controller===request) setHealth(navigator.onLine?"unreachable":"offline");
      } finally {clearTimeout(timer);}
    }
    healthCheck.current=probe;
    const interval=setInterval(probe,30000);
    window.addEventListener("online",probe);
    window.addEventListener("offline",probe);
    document.addEventListener("visibilitychange",probe);
    probe();
    return ()=>{
      alive=false;controller?.abort();clearInterval(interval);
      window.removeEventListener("online",probe);
      window.removeEventListener("offline",probe);
      document.removeEventListener("visibilitychange",probe);
      healthCheck.current=null;
    };
  },[]);

  async function checkUpdate() {
    if (!registration.current || checking) return;
    setChecking(true);
    try {
      await registration.current.update();
      setWaiting(Boolean(registration.current.waiting && navigator.serviceWorker.controller));
      setWorkerStatus(registration.current.installing ? "Preparazione aggiornamento..." : "Verifica aggiornamenti completata.");
    } catch (error) {setWorkerStatus("Verifica non riuscita: " + error.message);}
    finally {setChecking(false);}
  }
  async function install() {
    if (!prompt) return;
    const event=prompt;
    setPrompt(null);
    try {await event.prompt();await event.userChoice;} catch { /* Browser may dismiss prompt. */ }
  }

  return <>
    {(health==="offline"||health==="unreachable") && <section className="pwa-banner" role="status">
      <strong>{health==="offline"?"Connessione assente":"Server SmartFridge non raggiungibile"}</strong>
      <span>I dati visualizzati potrebbero non essere aggiornati. Non vengono accodati salvataggi offline. Verifica eventuali operazioni interrotte prima di ripeterle.</span>
      <button type="button" onClick={()=>healthCheck.current?.()}>Riprova connessione</button>
    </section>}
    {waiting && <section className="pwa-banner" role="status">
      <strong>Nuova versione pronta</strong>
      <span>Termina le operazioni, chiudi tutte le finestre e schede SmartFridge (anche nel browser) e riapri l'app. Nessun aggiornamento forzato.</span>
    </section>}
    {showSettings && <section className="panel settings-section pwa-settings">
      <h3>Installazione e aggiornamenti</h3>
      <p>{standalone?"Modalità app installata":"Modalità browser"} · {workerStatus}</p>
      {!standalone && (prompt ? <button className="primary" type="button" onClick={install}>Installa SmartFridge</button> : <p>Su iPhone: Safari → Condividi → Aggiungi alla schermata Home → Apri come app web (se presente). Su Android o PC usa il menu di installazione del browser, se disponibile.</p>)}
      <p>Connessione al Raspberry: {health==="online"?"Disponibile":health==="checking"?"Verifica...":"Non disponibile"}</p>
      <button type="button" disabled={!registration.current||checking} onClick={checkUpdate}>{checking?"Verifica...":"Controlla aggiornamenti"}</button>
      <small>L'app richiede il Raspberry per leggere e modificare i dati. Solo le risorse statiche sono memorizzate nella cache.</small>
    </section>}
  </>;
}
