#!/usr/bin/env python3
"""Comprueba los diagramas Mermaid del portal.

1. Cada bloque ```mermaid de las fichas va precedido de <!-- diagrama: nombre --> y es idéntico
   a docs/assets/diagrams/<nombre>.mmd (equivalencia entre el diagrama integrado y su fuente).
2. Cada .mmd tiene su .svg, y no hay diagramas sin usar.
3. Con --render, valida la sintaxis de cada .mmd generándolo con mermaid-cli (necesita Node y npx)
   y, con --render --actualizar, regenera los SVG con el tema común (scripts/tema-mermaid.json).
"""
import json, os, pathlib, re, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
DIAG = DOCS / "assets" / "diagrams"
THEME = ROOT / "scripts" / "tema-mermaid.json"
LOCAL_MMDC = ROOT / "tests" / "node_modules" / ".bin" / "mmdc"
# Mermaid CLI fijado en tests/package-lock.json; si no está instalado, se usa npx con la misma versión.
MMDC = [str(LOCAL_MMDC)] if LOCAL_MMDC.exists() else ["npx", "-y", "@mermaid-js/mermaid-cli@11.4.2"]
BLOCK = re.compile(r"<!-- diagrama: ([\w-]+) -->\n\n?```mermaid\n(.*?)\n```", re.S)
FENCE = re.compile(r"^```mermaid$", re.M)

def main():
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
    if "--render" in sys.argv:
        # Configuración de Puppeteer: sin sandbox (CI) y, si se indica, el navegador local (CHROME_PATH).
        cfg = {"args": ["--no-sandbox"]}
        if os.environ.get("CHROME_PATH"):
            cfg["executablePath"] = os.environ["CHROME_PATH"]
        puppeteer = pathlib.Path(tempfile.gettempdir()) / "cd-puppeteer.json"
        puppeteer.write_text(json.dumps(cfg))
        for n in sorted(mmd):
            destino = DIAG / f"{n}.svg" if "--actualizar" in sys.argv else pathlib.Path(tempfile.gettempdir()) / f"cd-{n}.svg"
            r = subprocess.run(MMDC + ["-p", str(puppeteer), "-c", str(THEME), "-b", "white",
                                       "-i", str(DIAG / f"{n}.mmd"), "-o", str(destino)],
                               capture_output=True, text=True)
            if r.returncode:
                errores.append(f"{n}.mmd no se genera: {r.stderr.strip()[-300:]}")
        print(f"Generados con mermaid-cli: {len(mmd)} diagramas")
    print(f"Diagramas: {len(mmd)} fuentes, {len(usados)} usados en las fichas")
    for e in errores:
        print("ERROR", e)
    sys.exit(1 if errores else 0)

if __name__ == "__main__":
    main()
