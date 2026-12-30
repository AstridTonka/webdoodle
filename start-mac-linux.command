#!/bin/sh
# Starts webdoodle on this computer / startet webdoodle auf diesem Rechner
cd "$(dirname "$0")" || exit 1
node_bin=node
if [ -x ".runtime/node/bin/node" ]; then node_bin=".runtime/node/bin/node"; fi
if ! command -v "$node_bin" >/dev/null 2>&1; then
  echo "webdoodle needs Node.js 24.22.2 or newer: https://nodejs.org (choose “LTS”). Install it, then start this file again."
  echo "webdoodle braucht Node.js 24.22.2 oder neuer: https://nodejs.org („LTS“ wählen). Installieren und diese Datei noch einmal starten."
  exit 1
fi
exec "$node_bin" scripts/run.mjs serve.mjs --open
