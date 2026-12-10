#!/usr/bin/env python3
"""Comprueba los enlaces internos y las anclas del sitio generado (site/).

Complementa la validación de `mkdocs build --strict` con una comprobación sobre el HTML final:
cada href/src relativo debe apuntar a un fichero existente y cada #ancla a un id de la página.
"""
import os, pathlib, re, sys, html
from urllib.parse import urlsplit, unquote

SITE = pathlib.Path(__file__).resolve().parents[1] / "site"
# Las rutas absolutas incluyen la ruta base del sitio publicado (p. ej. /connectadona-docs/ en GitHub Pages)
BASE = urlsplit(os.environ.get("SITE_URL", "")).path.rstrip("/")
ATTR = re.compile(r'\s(?:href|src)="([^"]+)"')
IDS = re.compile(r'\sid="([^"]+)"')

def destino(pagina, url):
    partes = urlsplit(url)
    if partes.scheme or url.startswith(("//", "mailto:", "tel:", "data:", "javascript:")):
        return None, None
    ruta = unquote(partes.path)
    if not ruta:
        f = pagina
    else:
        if ruta.startswith("/"):
            if BASE and (ruta == BASE or ruta.startswith(BASE + "/")):
                ruta = ruta[len(BASE):] or "/"
            f = (SITE / ruta.lstrip("/")).resolve()
        else:
            f = (pagina.parent / ruta).resolve()
        if f.is_dir() or ruta.endswith("/"):
            f = f / "index.html"
    return f, unquote(partes.fragment)

def main():
    errores, n = [], 0
    ids_cache = {}
    for pagina in sorted(SITE.rglob("*.html")):
        texto = pagina.read_text()
        for url in ATTR.findall(texto):
            url = html.unescape(url)
            f, ancla = destino(pagina, url)
            if f is None:
                continue
            n += 1
            if not f.exists():
                errores.append(f"{pagina.relative_to(SITE)} -> {url} (no existe)")
                continue
            if ancla and f.suffix == ".html":
                if f not in ids_cache:
                    ids_cache[f] = {html.unescape(i) for i in IDS.findall(f.read_text())}
                if ancla not in ids_cache[f]:
                    errores.append(f"{pagina.relative_to(SITE)} -> {url} (ancla inexistente)")
    for e in errores:
        print("ERROR", e)
    print(f"Enlaces internos comprobados: {n}, rotos: {len(errores)}")
    sys.exit(1 if errores else 0)

if __name__ == "__main__":
    main()
