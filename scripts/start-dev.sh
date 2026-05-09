#!/bin/sh
set -eu

# Com bind mount + volume anónimo em apps/*/node_modules, as dependências não vêm do host:
# é preciso instalar dentro do container para alinhar package.json ao volume.
echo "[dockgres] npm install (backend)..."
(cd /workspace/apps/backend && npm install)

echo "[dockgres] npm install (frontend)..."
(cd /workspace/apps/frontend && npm install)

echo "[dockgres] starting backend..."
cd /workspace/apps/backend
npm run dev &
BACKEND_PID=$!

echo "[dockgres] starting frontend..."
cd /workspace/apps/frontend
npm run dev -- --host 0.0.0.0 --port 5173 &
FRONTEND_PID=$!

cleanup() {
  echo "[dockgres] stopping processes..."
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
  wait "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
}

trap cleanup INT TERM

while kill -0 "$BACKEND_PID" 2>/dev/null && kill -0 "$FRONTEND_PID" 2>/dev/null; do
  sleep 1
done

cleanup
