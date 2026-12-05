# Milestone 8.4 — Smart Shopping List

La lista condivisa usa SQLite (shopping_items, shopping_stock_targets); create_all
crea solo le nuove tabelle all'avvio. Nessuna modifica ai lotti esistenti.
Unità g, ml, pcs come nell'inventario. Una spunta non registra un acquisto in
inventario: inserire il lotto separatamente. Le voci libere non si associano
automaticamente al catalogo. Non sono previste liste multiple o account.

Scorta obiettivo per prodotto/unità. Suggerimento = max(0, obiettivo -
non scaduti - senza data - quantità catalogo già in lista non acquistata).
Scaduti esclusi, senza data da verificare. Nessuna conversione tra unità,
nessuna previsione o arrotondamento a confezione. Le voci acquistate non
sono scorte: finché non si registra il lotto il suggerimento può riapparire.
L'accettazione ricalcola in una transazione SQLite e respinge valori obsoleti.

La chat riceve un sottoinsieme in sola lettura di lista e suggerimenti per
domande con parole chiave relative alla spesa, con budget di ~800 caratteri
entro il budget complessivo del contesto. Nessuna scrittura tramite LLM.
Le risposte AI non sono garanzia di correttezza.

## Test
Dalla root: docker compose up -d --build --no-deps backend
poi docker compose up -d --build --no-deps frontend.
Eseguire:
docker compose exec -T backend python -m compileall -q /app/app
docker compose run --rm --no-deps -v "$PWD/backend/tests:/tmp/tests:ro" backend python -m unittest discover -s /tmp/tests -p "test_shopping.py" -v
Eseguire anche i test precedenti con -p "test_*.py".
Verificare lista su due dispositivi, CRUD, persistenza dopo riavvio,
scorta con lotti scaduti/senza data, accettazione duplicata, chat e mobile.
