#!/usr/bin/env python3
"""Revisión de confidencialidad del sitio GENERADO (site/), no solo de las fuentes.

Recorre todos los ficheros del sitio, incluidos el índice del buscador, SVG, JavaScript y CSS,
y falla si encuentra:
  - tipos de fichero no autorizados (SQL, OpenAPI, fuentes .mmd, mapas de código, artefactos del SO);
  - referencias a material interno (carpetas confidenciales, auditoría, IDs de hallazgos);
  - rutas locales, direcciones locales o de red privada;
  - patrones de credenciales o secretos;
  - correos electrónicos que no sean de dominios de ejemplo;
  - peticiones a dominios externos en HTML/JS/CSS (salvo enlaces de texto permitidos).
"""
import os, pathlib, re, sys, json

ROOT = pathlib.Path(__file__).resolve().parents[1]
SITE = ROOT / "site"

EXT_PROHIBIDAS = {".sql", ".mmd", ".map", ".env", ".pem", ".key", ".zip", ".tgz", ".py", ".sh"}
NOMBRES_PROHIBIDOS = {"openapi.json", ".DS_Store", "Thumbs.db", "MANIFIESTO.md", "manifiesto.sha256"}
EMAIL_OK = re.compile(r"@(example\.(org|com|cat)|exemple\.(org|cat)|entitat\.example\.org)$", re.I)

PATRONES = {
    "material interno": re.compile(r"confidencial|internal-restricted|/audit/|deliverables/|assessment/|evidence/|\bP0\d-\d{2}\b|\bSEC-\d{2}\b|\bOPS-\d{2}\b|\bDS-\d{2}\b", re.I),
    "ruta local": re.compile(r"/Users/|/private/tmp|C:\\\\Users|file://"),
    "dirección local o privada": re.compile(r"\b(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)\b"),
    "credencial": re.compile(r"(sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|ghp_[A-Za-z0-9]{30,}|xox[bp]-[A-Za-z0-9-]{10,}|(password|passwd|secret|api_key|apikey)\s*[:=]\s*['\"][^'\"*]{4,})", re.I),
    "infraestructura": re.compile(r"arn:aws:|amazonaws\.com|cloudfront\.net|\b(?:account(?:[_ ]?id)?|cuenta)\W{0,5}\d{12}\b", re.I),
}
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
# Recursos externos que el navegador cargaría (scripts, estilos, fuentes, imágenes)
CARGA_EXTERNA = re.compile(r"""(?:src|href)\s*=\s*["'](https?://[^"']+)["'][^>]*?(?:rel=["']?(?:stylesheet|preload|preconnect|modulepreload|icon)|>)|url\(\s*["']?(https?://[^)"']+)""", re.I)
# Enlaces propios permitidos: la aplicación y la URL del propio sitio publicado (enlaces canónicos)
# Entorno de demostración (stage) enlazado desde la cabecera: única URL de infraestructura autorizada
ENTORNO_DEMO = "https://d100kwsh1k6dzg.cloudfront.net/"
ENLACES_OK = tuple(u for u in ("https://app.connectadona.org", ENTORNO_DEMO, os.environ.get("SITE_URL", "")) if u)

def main():
    if not SITE.exists():
        sys.exit("No existe site/: ejecuta antes el build")
    errores = []
    n = 0
    for f in sorted(SITE.rglob("*")):
        if not f.is_file():
            continue
        n += 1
        rel = f.relative_to(SITE).as_posix()
        if f.suffix.lower() in EXT_PROHIBIDAS or f.name in NOMBRES_PROHIBIDOS or f.name.startswith("._"):
            errores.append(f"fichero no autorizado: {rel}")
            continue
        if f.suffix.lower() in {".png", ".jpg", ".jpeg", ".gif", ".webp", ".woff2", ".woff", ".ico"}:
            datos = f.read_bytes()
            for marca in (b"tEXt", b"iTXt", b"zTXt", b"eXIf", b"Exif"):
                if f.suffix.lower() == ".png" and marca in datos[:200000] and marca != b"Exif":
                    errores.append(f"metadatos ({marca.decode()}) en {rel}")
            continue
        texto = f.read_text(errors="ignore")
        es_vendor = "/vendor/" in rel or rel.startswith("assets/javascripts/bundle") or rel.startswith("assets/javascripts/lunr") or rel.startswith("assets/javascripts/workers")
        for nombre, pat in PATRONES.items():
            if es_vendor and nombre in ("dirección local o privada", "credencial", "infraestructura"):
                continue  # bibliotecas de terceros (Mermaid, Material, lunr): sin contenido del proyecto
            for m in pat.finditer(texto):
                if nombre == "infraestructura" and texto.startswith(ENTORNO_DEMO, max(0, texto.rfind("https://", 0, m.end()))) and m.start() < texto.rfind("https://", 0, m.end()) + len(ENTORNO_DEMO):
                    continue  # el enlace autorizado al entorno de demostración
                errores.append(f"{nombre} en {rel}: «{texto[max(0,m.start()-40):m.end()+40].strip()}»")
        if not es_vendor:
            for m in EMAIL.finditer(texto):
                if not EMAIL_OK.search(m.group(0)):
                    errores.append(f"correo no ficticio en {rel}: {m.group(0)}")
            if f.suffix in {".html", ".css", ".js"}:
                for m in CARGA_EXTERNA.finditer(texto):
                    url = m.group(1) or m.group(2)
                    if url and not url.startswith(ENLACES_OK) and not re.search(r"<a\s[^>]*$", texto[max(0, m.start()-200):m.start()]):
                        errores.append(f"recurso externo en {rel}: {url}")
    idx = SITE / "search" / "search_index.json"
    if idx.exists():
        docs = json.loads(idx.read_text())["docs"]
        print(f"Índice del buscador: {len(docs)} entradas revisadas")
    for e in errores:
        print("ERROR", e)
    print(f"Sitio revisado: {n} ficheros, {len(errores)} incidencias")
    sys.exit(1 if errores else 0)

if __name__ == "__main__":
    main()
