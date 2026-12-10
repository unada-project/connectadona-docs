#!/usr/bin/env python3
"""Manifiesto de distribución del contenido del portal (docs/).

  python scripts/integridad.py generar   -> escribe MANIFIESTO.md y manifiesto.sha256 en la raíz
  python scripts/integridad.py verificar -> comprueba que docs/ coincide exactamente con el manifiesto

El manifiesto queda fuera de docs/ y no se publica con el sitio.
"""
import hashlib, pathlib, sys, datetime

ROOT = pathlib.Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
SHA = ROOT / "manifiesto.sha256"
MD = ROOT / "MANIFIESTO.md"
ARTEFACTOS = {".DS_Store", "Thumbs.db", "desktop.ini"}

def ficheros():
    out = []
    for f in sorted(DOCS.rglob("*")):
        if not f.is_file():
            continue
        if f.name in ARTEFACTOS or f.name.startswith("._") or "__MACOSX" in f.parts:
            raise SystemExit(f"Artefacto del sistema operativo en docs/: {f.relative_to(ROOT)} (elimínalo)")
        out.append(f)
    return out

def huella(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()

def generar():
    fs = ficheros()
    lineas = [f"{huella(f)}  {f.relative_to(ROOT).as_posix()}" for f in fs]
    SHA.write_text("\n".join(lineas) + "\n")
    total = sum(f.stat().st_size for f in fs)
    grupos = {}
    for f in fs:
        rel = f.relative_to(DOCS)
        grupo = rel.parts[0] if len(rel.parts) > 1 else "raíz"
        if rel.parts[0] == "assets" and len(rel.parts) > 2:
            grupo = "assets/" + rel.parts[1]
        grupos.setdefault(grupo, []).append(f)
    md = ["# Manifiesto de distribución del portal", "",
          f"Generado el {datetime.date.today().isoformat()} con `scripts/integridad.py generar`. "
          "Lista los ficheros fuente autorizados del portal (`docs/`) con su huella SHA-256; "
          "`manifiesto.sha256` contiene las huellas completas y `scripts/integridad.py verificar` las comprueba.", "",
          f"**Total:** {len(fs)} ficheros, {total/1024/1024:.2f} MB.", ""]
    for g in sorted(grupos):
        md += [f"## {g}", "", "| Fichero | Tamaño | SHA-256 (inicio) |", "|---|---|---|"]
        for f in grupos[g]:
            md.append(f"| `{f.relative_to(ROOT).as_posix()}` | {f.stat().st_size/1024:.1f} KB | `{huella(f)[:16]}` |")
        md.append("")
    MD.write_text("\n".join(md))
    print(f"Manifiesto generado: {len(fs)} ficheros")

def verificar():
    if not SHA.exists():
        raise SystemExit("Falta manifiesto.sha256: ejecuta 'generar'")
    esperado = {}
    for l in SHA.read_text().splitlines():
        h, ruta = l.split("  ", 1)
        esperado[ruta] = h
    actual = {f.relative_to(ROOT).as_posix(): huella(f) for f in ficheros()}
    errores = [f"cambiado: {r}" for r in esperado if r in actual and actual[r] != esperado[r]]
    errores += [f"falta: {r}" for r in esperado if r not in actual]
    errores += [f"no autorizado (no figura en el manifiesto): {r}" for r in actual if r not in esperado]
    for e in errores:
        print("ERROR", e)
    print(f"Integridad: {len(actual)} ficheros comprobados, {len(errores)} discrepancias")
    sys.exit(1 if errores else 0)

if __name__ == "__main__":
    {"generar": generar, "verificar": verificar}.get(sys.argv[1] if len(sys.argv) > 1 else "", lambda: sys.exit(__doc__))()
