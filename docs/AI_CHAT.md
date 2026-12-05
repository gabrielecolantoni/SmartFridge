# Milestone 8.2 — AI Chat Interface

La pagina /assistant usa /api/ai/health e POST /api/ai/chat/stream tramite Caddy.
Non richiede nuovi pacchetti, database o servizi. Il formato NDJSON viene decodificato
progressivamente; gli errori in-stream e le risposte interrotte sono distinti da quelle complete.

Lo storico visibile è conservato nella sessionStorage del browser (ultimi 40 messaggi),
non sincronizzato tra dispositivi. Al modello vengono inviati solo turni completi recenti,
entro i limiti di 6 messaggi, 1500 caratteri per messaggio e 3500 caratteri totali.
La UI supporta un sottoinsieme Markdown sicuro (grassetto, codice inline, titoli e righe);
non interpreta HTML o link arbitrari. Interrompi annulla la richiesta HTTP nel browser:
verificare sul Raspberry che Ollama liberi effettivamente la generazione.

## Verifica
- `cd frontend && node --test tests/*.test.js`
- `npm ci && npm run build` (nel frontend, con versione Node compatibile)
- Dalla root: `docker compose up -d --build --no-deps frontend`
- Aprire la PWA: navigazione AI, stato online, risposta incrementale, domanda successiva
  sul contesto, interruzione, nuova chat, refresh, cambio tema e viewport mobile.
- Con Ollama spento, controllare che l'AI segnali errore e l'inventario continui a funzionare.
- Verificare anche la concorrenza da due schede e il ripristino dopo l'annullamento.
- Il modello non legge ancora l'inventario. Nessuna azione automatica.

Non pubblicare gli endpoint su Internet senza autenticazione.
