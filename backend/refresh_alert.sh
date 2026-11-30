#!/bin/bash
set -euo pipefail

# Cartella in cui si trova Docker compose
cd "$(dirname "$(realpath "$0")")"

echo "====================="
echo "SmartFridge - Refresh scadenze"
date -Is

docker compose exec -T backend python - <<'PY'
from app.database import SessionLocal
from app.alerts import refresh_expiry_alerts
import json

with SessionLocal() as db:
	result = refresh_expiry_alerts(
		days=7,
		db=db
	)

print(json.dumps(result, indent=2))
PY

echo "Aggiornamento completato"


