#!/usr/bin/env bash
# Comandos del portal de documentación. Uso: scripts/portal.sh <orden>
#   instalar     entorno virtual Python (.venv) y dependencias de las pruebas (tests/node_modules)
#   servir       portal en local con recarga automática: http://127.0.0.1:8000
#   generar      build estricto del sitio estático en site/
#   servir-sitio sirve el sitio generado (site/) en http://127.0.0.1:8765
#   validar      integridad + Mermaid + build estricto + enlaces + contenido distribuible
#   probar       validación funcional con Playwright contra el sitio generado (requiere servir-sitio)
#   capturas     capturas reales del portal en revision/capturas (requiere servir-sitio)
#   imprimir     PDF de prueba de F03, F04 y F06 en revision/pdf (evidencia interna; requiere servir-sitio)
#   diagramas    copia los bloques Mermaid de las fichas a sus .mmd, regenera los SVG que cambiaron y el manifiesto
#   manifiesto   regenera el manifiesto SHA-256 del contenido (tras cambiar docs/)
set -euo pipefail
cd "$(dirname "$0")/.."
export NO_MKDOCS_2_WARNING=1
PY=.venv/bin/python
case "${1:-}" in
  instalar)
    python3.12 -m venv .venv
    $PY -m pip install --upgrade pip
    $PY -m pip install -r requirements.txt
    PUPPETEER_SKIP_DOWNLOAD=true npm ci --prefix tests --ignore-scripts
    npx --prefix tests playwright install chromium ;;
  servir)       .venv/bin/mkdocs serve -a 127.0.0.1:8000 ;;
  generar)      .venv/bin/mkdocs build --strict ;;
  servir-sitio) $PY -m http.server 8765 --bind 127.0.0.1 -d site ;;
  validar)
    $PY scripts/integridad.py verificar
    $PY scripts/comprobar_mermaid.py --render
    .venv/bin/mkdocs build --strict
    $PY scripts/comprobar_enlaces.py
    $PY scripts/revisar_distribuible.py ;;
  probar)       node tests/validar-portal.mjs "${2:-http://127.0.0.1:8765}" ;;
  capturas)     node tests/capturas.mjs "${2:-http://127.0.0.1:8765}" ;;
  imprimir)     node tests/imprimir.mjs "${2:-http://127.0.0.1:8765}" ;;
  diagramas)
    $PY scripts/comprobar_mermaid.py --sincronizar --render --actualizar
    $PY scripts/integridad.py generar ;;
  manifiesto)   $PY scripts/integridad.py generar ;;
  *) sed -n '2,13p' "$0"; exit 1 ;;
esac
