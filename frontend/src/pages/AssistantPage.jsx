import { Fragment, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import SfIcon from "../components/SfIcon";
import { CHAT_LIMITS, buildChatHistory, getAiHealth, streamAiChat } from "../services/aiChat";
import "./AssistantPage.css";

const STORAGE_KEY = "smartfridge_ai_chat_v1";
const EXAMPLES = [
  "Cosa ho attualmente in frigorifero?",
  "Quali prodotti devo consumare prima?",
  "Cosa posso cucinare con quello che ho?",
  "Cosa mi suggerisci di comprare in base alla lista della spesa e alle scorte obiettivo?"
];

function loadMessages() {
  try {
    const data = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(data)) return [];
    return data.filter(m => m && typeof m.id === "string" &&
      ["user", "assistant"].includes(m.role) && typeof m.content === "string")
      .slice(-40).map(m => ({
        ...m, status: m.status === "streaming" ? "stopped" : m.status
      }));
  } catch { return []; }
}

// Render a small safe Markdown subset as React text (never raw HTML).
function InlineText({ text }) {
  return text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4)
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2)
      return <code key={index}>{part.slice(1, -1)}</code>;
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function MessageText({ text }) {
  return text.split("\n").map((line, index) => {
    if (/^#{1,6}\s/.test(line)) return <strong className="ai-text-heading" key={index}><InlineText text={line.replace(/^#{1,6}\s+/, "")} /></strong>;
    return <div key={index} className="ai-text-line"><InlineText text={line || " "} /></div>;
  });
}

export default function AssistantPage() {
  const [messages, setMessages] = useState(loadMessages);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState({ status: "checking" });
  const [error, setError] = useState("");
  const [healthVersion, setHealthVersion] = useState(0);
  const active = useRef(null);
  const log = useRef(null);
  const composer = useRef(null);
  const followScroll = useRef(true);

  useEffect(() => {
    const controller = new AbortController();
    getAiHealth(controller.signal).then(result => {
      if (!controller.signal.aborted) setHealth(result);
    }).catch(() => {
      if (!controller.signal.aborted) setHealth({ status: "offline" });
    });
    return () => controller.abort();
  }, [healthVersion]);

  useEffect(() => () => {
    active.current?.abort();
    active.current = null;
  }, []);

  useEffect(() => {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40))); }
    catch { /* Chat remains available in memory. */ }
    if (followScroll.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages]);

  function refreshHealth() {
    setHealth({ status: "checking" });
    setHealthVersion(value => value + 1);
  }

  function newConversation() {
    if (active.current) return;
    setMessages([]);
    setDraft("");
    setError("");
    try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* Optional storage. */ }
    composer.current?.focus();
  }

  async function send(event) {
    event.preventDefault();
    const message = draft.trim();
    if (active.current || !message || message.length > CHAT_LIMITS.message) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setDraft("");
    followScroll.current = true;
    const id = globalThis.crypto?.randomUUID?.() || String(Date.now());
    const assistantId = id + "-assistant";
    const history = buildChatHistory(messages, message);
    let receivedDone = false;
    let receivedText = false;
    setMessages(previous => [...previous.slice(-38),
      { id, role: "user", content: message },
      { id: assistantId, role: "assistant", content: "", status: "streaming" }
    ]);
    const update = updater => setMessages(previous =>
      previous.map(m => m.id === assistantId ? updater(m) : m));
    try {
      await streamAiChat({ message, history, signal: controller.signal, onEvent: chunk => {
        if (active.current !== controller || controller.signal.aborted) return;
        if (chunk.type === "delta") {
          if (chunk.content.trim()) receivedText = true;
          update(m => ({ ...m, content: m.content + chunk.content }));
        } else if (chunk.type === "done") {
          if (!receivedText) throw new Error("Il modello ha restituito una risposta vuota.");
          receivedDone = true;
          update(m => ({ ...m, status: "complete", metrics: {
            seconds: chunk.duration_seconds,
            speed: chunk.tokens_per_second,
            reason: chunk.done_reason,
            inventory: chunk.inventory_context
          }}));
          setHealth({ status: "online", model: chunk.model });
        }
      }});
    } catch (failure) {
      if (active.current !== controller) return;
      if (controller.signal.aborted) {
        // Finalize cancellation below, including a race with the done event.
      } else {
        update(m => ({ ...m, status: "error" }));
        setError(failure.message || "Impossibile completare la risposta.");
        if (failure.code !== "busy") refreshHealth();
      }
    } finally {
      if (active.current === controller) {
        if (controller.signal.aborted && !receivedDone) update(m => ({ ...m, status: "stopped" }));
        active.current = null;
        setBusy(false);
      }
    }
  }

  const online = health.status === "online";
  return (
    <section className="ai-page" aria-labelledby="ai-title">
      <div className="ai-header">
        <div className="ai-heading">
          <span className="ai-icon"><SfIcon name="bot" size={28}/></span>
          <div>
            <h1 id="ai-title">Assistente AI</h1>
            <p className="ai-health" role="status">
              <span className={"ai-dot" + (online ? " online" : "")} />
              {online ? "Online · " + (health.model || "Modello locale") :
                health.status === "checking" ? "Verifica disponibilità..." : "Assistente non raggiungibile"}
            </p>
          </div>
        </div>
        <div className="ai-actions">
          <button type="button" onClick={refreshHealth} disabled={health.status === "checking"} aria-label="Verifica disponibilità AI" title="Verifica disponibilità"><SfIcon name="refresh" size={18}/></button>
          <button type="button" onClick={newConversation} disabled={busy || (!messages.length && !draft)}>Nuova chat</button>
        </div>
      </div>
      <p className="ai-notice">Elaborazione locale sul Raspberry Pi. L'assistente consulta le scorte aggiornate a ogni domanda, in sola lettura. I consigli possono essere incompleti: verifica sempre i dati nell'inventario. <Link to="/shopping">Apri la lista della spesa</Link>.</p>
      <div className="ai-panel">
        <div className="ai-log" ref={log} role="log" aria-label="Conversazione" aria-live="off"
          onScroll={event => {
            const node = event.currentTarget;
            followScroll.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80;
          }}>
          {!messages.length && <div className="ai-empty">
            <SfIcon name="bot" size={42}/>
            <h2>Come posso aiutarti?</h2>
            <p>Chiedimi consigli sulla spesa, ricette e organizzazione degli alimenti.</p>
            <div className="ai-examples">
              {EXAMPLES.map(example => <button key={example} type="button" onClick={() => {
                setDraft(example);
                composer.current?.focus();
              }}>{example}</button>)}
            </div>
          </div>}
          {messages.map(m => <article key={m.id} className={"ai-message " + m.role}>
            <span className="ai-author">{m.role === "user" ? "Tu" : "SmartFridge AI"}</span>
            <div className="ai-content">
              {m.role === "assistant" ? <MessageText text={m.content} /> : m.content}
              {m.status === "streaming" && <span className="ai-cursor" aria-hidden="true">▍</span>}
              {!m.content && m.status === "streaming" && <span className="ai-muted">Preparazione della risposta...</span>}
            </div>
            {m.status === "stopped" && <small className="ai-muted">Generazione interrotta.</small>}
            {m.status === "error" && <small className="ai-muted">Risposta non completata.</small>}
            {m.status === "complete" && m.metrics?.inventory && <small className="ai-muted">
              Inventario del {m.metrics.inventory.date} · {m.metrics.inventory.included_products}/{m.metrics.inventory.total_products} prodotti con scorte nel contesto
              {m.metrics.inventory.partial ? " · Contesto parziale" : ""}
            </small>}
            {m.status === "complete" && m.metrics && <small className="ai-muted">
              {Number.isFinite(m.metrics.seconds) ? m.metrics.seconds.toFixed(1) + " s" : ""}
              {Number.isFinite(m.metrics.speed) ? " · " + m.metrics.speed.toFixed(1) + " tok/s" : ""}
              {m.metrics.reason === "length" ? " · Limite di generazione raggiunto" : ""}
            </small>}
          </article>)}
        </div>
        <div className="ai-composer-wrap">
          {error && <p className="ai-error" role="alert">{error}</p>}
          <p className="ai-status" role="status">{busy ? "Generazione in corso..." : messages.length ? "Pronto per un nuovo messaggio." : ""}</p>
          <form className="ai-composer" onSubmit={send}>
            <textarea ref={composer} value={draft} onChange={event => setDraft(event.target.value)}
              placeholder="Scrivi un messaggio..." aria-label="Messaggio per SmartFridge AI" rows={2}
              maxLength={CHAT_LIMITS.message}
              onKeyDown={event => {
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }} />
            {busy ? <button type="button" onClick={() => active.current?.abort()}>Interrompi</button> :
              <button type="submit" className="primary" disabled={!draft.trim()}>Invia</button>}
          </form>
          <div className="ai-footer"><small>Memoria di sessione; il contesto inventario ha priorità.</small><small>{draft.length}/{CHAT_LIMITS.message}</small></div>
        </div>
      </div>
    </section>
  );
}
