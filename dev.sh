#!/usr/bin/env bash
# Rebuild and serve on http://localhost:3000 (the port the API allows).
set -e
cd "$(dirname "$(readlink -f "$0")")"
uv run build/build.py
cd dist
exec python3 -m http.server "${1:-3000}"
