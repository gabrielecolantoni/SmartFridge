import { apiRequest } from "./api.js";

export const CHAT_LIMITS = Object.freeze({ message: 1500, history: 6, context: 3500 });

export function getAiHealth(signal) {
  return apiRequest("/ai/health", { signal, cache: "no-store" });
}

// Only complete user/assistant turns enter the model context. Keep the
// newest complete turns and bound them by the backend schema.
export function buildChatHistory(messages, nextMessage) {
  let remaining = CHAT_LIMITS.context - nextMessage.trim().length;
  const history = [];
  for (let i = messages.length - 1; i > 0 && history.length < CHAT_LIMITS.history; i--) {
    const assistant = messages[i];
    const user = messages[i - 1];
    if (assistant.role !== "assistant" || assistant.status !== "complete" || user.role !== "user") continue;
    const question = user.content.trim();
    const answer = assistant.content.trim();
    if (!question || !answer || question.length > CHAT_LIMITS.message) { i--; continue; }
    const available = Math.min(CHAT_LIMITS.message, remaining - question.length);
    if (available < 1) break;
    let excerpt = answer;
    if (answer.length > available) {
      // Avoid splitting a Unicode surrogate pair.
      excerpt = answer.slice(0, Math.max(0, available - 1));
      if (/[\uD800-\uDBFF]$/.test(excerpt)) excerpt = excerpt.slice(0, -1);
      excerpt = excerpt.trimEnd() + "…";
    }
    history.unshift({ role: "user", content: question }, { role: "assistant", content: excerpt });
    remaining -= question.length + excerpt.length;
    i--;
    if (excerpt !== answer) break;
  }
  return history;
}

export async function readChatStream(body, onEvent) {
  if (!body) throw new Error("Streaming non disponibile nel browser.");
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let done = false;
  function consume(line) {
    if (!line.trim()) return;
    let event;
    try { event = JSON.parse(line); }
    catch { throw new Error("Risposta AI non valida."); }
    if (event?.type === "error") {
      const error = new Error(typeof event.message === "string" ? event.message : "Errore AI.");
      error.code = event.code;
      throw error;
    }
    if (event?.type === "delta" && typeof event.content === "string") {
      onEvent(event);
    } else if (event?.type === "done") {
      done = true;
      onEvent(event);
    } else {
      throw new Error("Evento AI non riconosciuto.");
    }
  }
  try {
    while (!done) {
      const part = await reader.read();
      if (part.done) {
        buffer += decoder.decode();
        if (buffer.trim()) consume(buffer);
        break;
      }
      buffer += decoder.decode(part.value, { stream: true });
      let newline;
      while (!done && (newline = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        consume(line);
      }
    }
    if (!done) throw new Error("Risposta AI interrotta prima del completamento.");
  } finally {
    try { await reader.cancel(); } catch { /* Already closed or aborted. */ }
    reader.releaseLock();
  }
}

export async function streamAiChat({ message, history, signal, onEvent }) {
  const response = await fetch("/api/ai/chat/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
    body: JSON.stringify({ message, history }),
    signal,
    cache: "no-store"
  });
  if (!response.ok) {
    let detail;
    try { detail = (await response.json()).detail; } catch { /* HTTP status fallback. */ }
    throw new Error(typeof detail === "string" ? detail : "Richiesta AI non riuscita (HTTP " + response.status + ").");
  }
  if (!(response.headers.get("content-type") || "").includes("application/x-ndjson")) {
    throw new Error("Il server non ha restituito uno stream AI valido.");
  }
  await readChatStream(response.body, onEvent);
}
