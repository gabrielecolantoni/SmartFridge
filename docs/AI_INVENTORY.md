# Milestone 8.3 — Inventory Awareness

Entrambi gli endpoint chat leggono un nuovo snapshot SQLite in sola lettura
prima di chiamare Ollama. Una singola SELECT aggrega per prodotto, unità e
posizione. Le quantità non scadute, senza data e scadute sono distinte;
la quantità entro sette giorni è un sottoinsieme dei non scaduti.
La data è Europe/Rome. I lotti a zero sono esclusi. La sessione DB viene
chiusa prima dell'inferenza, e un errore DB restituisce 503.

Il contesto JSON è compatto e seleziona prodotti interi (tutte le unità e
posizioni), dando precedenza ai termini della domanda, poi alla cronologia
utente e alle scadenze. Limiti indicativi: 2200 caratteri snapshot e 3400
complessivi per snapshot/domanda/storico, escluso system prompt e template.
Non è un conteggio token. Non vengono inviati necessariamente tutti i
prodotti. Selezione euristica: non comprende sinonimi complessi. Le
risposte possono contenere errori; nessun accesso in scrittura, previsioni
o calcolo nutrizionale affidato al modello. Controllare scorte nell'app.

GET /ai/inventory-context?message=... restituisce colonne, righe e metadati
del contesto (senza cronologia); non esegue inferenza. Le quantità delle
righe sono stringhe decimali. I due endpoint chat restituiscono anche
inventory_context nei metadati finali, visualizzati nella PWA.

## Validazione
- Dalla root: docker compose up -d --build --no-deps backend
- Poi: docker compose up -d --build --no-deps frontend
- Verificare /ai/inventory-context, chat normale e streaming.
- Confrontare quantità e unità con inventario, testare lotti scaduti, senza
  data, scadenza oggi e modifica scorte fra due domande. Verificare
  selezione mirata e segnalazione del contesto parziale.
- Controllare le ricette e che gli ingredienti mancanti siano dichiarati.
- Ripetere i test AI 8.2, inventario e FEFO; verificare tempi e RAM.
- Per i test Python: dalla root docker compose run --rm --no-deps
  -v "$PWD/backend/tests:/tmp/tests:ro" backend python -m unittest
  discover -s /tmp/tests (oppure eseguire il comando in una sola riga).
  I test del contesto usano un database SQLite in memoria e mock Ollama.
