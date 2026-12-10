#!/usr/bin/env python3
"""Comprueba los diagramas Mermaid del portal.

1. Cada bloque ```mermaid de las fichas va precedido de <!-- diagrama: nombre --> y es idéntico
   a docs/assets/diagrams/<nombre>.mmd (equivalencia entre el diagrama integrado y su fuente).
2. Cada .mmd tiene su .svg, y no hay diagramas sin usar.
3. Cada SVG está generado desde la versión actual de su .mmd: diagramas.sha256 guarda la huella de
   la fuente con la que se generó cada SVG. Mermaid dibuja algunas formas con trazos aleatorios, por
   lo que el SVG no se puede comparar byte a byte con uno recién generado.
4. Con --render, valida la sintaxis de cada .mmd generándolo con mermaid-cli (necesita Node y npx).

Mantenimiento (el bloque de la ficha es la fuente que se edita):
  --sincronizar          copia cada bloque ```mermaid de las fichas a su .mmd
  --render --actualizar  regenera los SVG cuya fuente cambió (o todos con --todos) y registra su huella
  scripts/portal.sh diagramas  hace las dos cosas y regenera el manifiesto
"""
import hashlib, json, os, pathlib, re, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
DIAG = DOCS / "assets" / "diagrams"
THEME = ROOT / "scripts" / "tema-mermaid.json"
LOCAL_MMDC = ROOT / "tests" / "node_modules" / ".bin" / "mmdc"
# Mermaid CLI fijado en tests/package-lock.json; si no está instalado, se usa npx con la misma versión.
MMDC = [str(LOCAL_MMDC)] if LOCAL_MMDC.exists() else ["npx", "-y", "@mermaid-js/mermaid-cli@11.4.2"]
BLOCK = re.compile(r"<!-- diagrama: ([\w-]+) -->\n\n?```mermaid\n(.*?)\n```", re.S)
FENCE = re.compile(r"^```mermaid$", re.M)
HUELLAS = ROOT / "diagramas.sha256"

def huella(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def leer_huellas():
    if not HUELLAS.exists():
        return {}
    return {n: h for h, n in (l.split() for l in HUELLAS.read_text().splitlines() if l.strip())}

def chromium_playwright():
    """Chromium que instala Playwright (scripts/portal.sh instalar): evita depender de un Chrome del sistema."""
    try:
        r = subprocess.run(["node", "-e", "process.stdout.write(require('playwright').chromium.executablePath())"],
                           cwd=ROOT / "tests", capture_output=True, text=True, timeout=30)
        return r.stdout if r.returncode == 0 and pathlib.Path(r.stdout).exists() else ""
    except (OSError, subprocess.TimeoutExpired):
        return ""

def sincronizar():
    """Copia el bloque de cada ficha a su .mmd (la ficha es la fuente que se edita)."""
    cambios = []
    for md in sorted(DOCS.rglob("*.md")):
        for nombre, cuerpo in BLOCK.findall(md.read_text()):
            fuente = DIAG / f"{nombre}.mmd"
            nuevo = cuerpo.rstrip("\n") + "\n"
            if not fuente.exists() or fuente.read_text() != nuevo:
                fuente.write_text(nuevo)
                cambios.append(fuente.name)
    print(f"Sincronizados desde las fichas: {len(cambios)} diagramas" + (f" ({', '.join(cambios)})" if cambios else ""))

def main():
    if "--sincronizar" in sys.argv:
        sincronizar()
    errores = []
    usados = set()
    for md in sorted(DOCS.rglob("*.md")):
        s = md.read_text()
        n_fences = len(FENCE.findall(s))
        bloques = BLOCK.findall(s)
        if n_fences != len(bloques):
            errores.append(f"{md.relative_to(ROOT)}: {n_fences} bloques mermaid, {len(bloques)} con marcador")
        for nombre, cuerpo in bloques:
            usados.add(nombre)
            fuente = DIAG / f"{nombre}.mmd"
            if not fuente.exists():
                errores.append(f"{md.relative_to(ROOT)}: falta {fuente.name}")
            elif fuente.read_text().rstrip("\n") != cuerpo.rstrip("\n"):
                errores.append(f"{md.relative_to(ROOT)}: el bloque '{nombre}' difiere de {fuente.name}")
    mmd = {f.stem for f in DIAG.glob("*.mmd")}
    for n in sorted(mmd - usados):
        errores.append(f"diagrama sin usar: {n}.mmd")
    for n in sorted(mmd):
        if not (DIAG / f"{n}.svg").exists():
            errores.append(f"falta {n}.svg")
    huellas = leer_huellas()
    pendientes = {n for n in mmd if huellas.get(n) != huella(DIAG / f"{n}.mmd") or not (DIAG / f"{n}.svg").exists()}
    actualizar = "--render" in sys.argv and "--actualizar" in sys.argv
    if not actualizar:
        for n in sorted(pendientes):
            errores.append(f"{n}.svg no corresponde a la versión actual de {n}.mmd: ejecuta scripts/portal.sh diagramas")
    if "--render" in sys.argv:
        # Configuración de Puppeteer: sin sandbox (CI) y, si se indica, el navegador local (CHROME_PATH).
        cfg = {"args": ["--no-sandbox"]}
        chrome = os.environ.get("CHROME_PATH") or chromium_playwright()
        if chrome:
            cfg["executablePath"] = chrome
        puppeteer = pathlib.Path(tempfile.gettempdir()) / "cd-puppeteer.json"
        puppeteer.write_text(json.dumps(cfg))
        regenerar = mmd if "--todos" in sys.argv else pendientes
        for n in sorted(mmd):
            destino = DIAG / f"{n}.svg" if actualizar and n in regenerar else pathlib.Path(tempfile.gettempdir()) / f"cd-{n}.svg"
            r = subprocess.run(MMDC + ["-p", str(puppeteer), "-c", str(THEME), "-b", "white",
                                       "-i", str(DIAG / f"{n}.mmd"), "-o", str(destino)],
                               capture_output=True, text=True)
            if r.returncode:
                lineas = [l.strip() for l in r.stderr.splitlines() if l.strip()]
                motivo = next((l for l in lineas if "error" in l.lower() and "at " not in l[:4]), lineas[-1] if lineas else "")
                errores.append(f"{n}.mmd no se genera: {motivo[:300]}")
            elif actualizar and n in regenerar:
                huellas[n] = huella(DIAG / f"{n}.mmd")
        print(f"Generados con mermaid-cli: {len(mmd)} diagramas")
        if actualizar:
            huellas = {n: h for n, h in huellas.items() if n in mmd}
            HUELLAS.write_text("".join(f"{huellas[n]}  {n}\n" for n in sorted(huellas)))
            print(f"SVG regenerados: {len(regenerar)}" + (f" ({', '.join(sorted(regenerar))})" if regenerar and len(regenerar) < len(mmd) else ""))
    print(f"Diagramas: {len(mmd)} fuentes, {len(usados)} usados en las fichas")
    for e in errores:
        print("ERROR", e)
    sys.exit(1 if errores else 0)

if __name__ == "__main__":
    main()
