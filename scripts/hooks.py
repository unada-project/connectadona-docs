"""Hooks de MkDocs del portal.

- Excluye del buscador el código de los diagramas Mermaid.
- Elimina del sitio generado los mapas de código fuente (*.map) del tema, que no aportan nada
  a la distribución, y sus referencias (sourceMappingURL).
"""
import pathlib


def on_page_content(html, **kwargs):
    """Excluye del índice del buscador el código fuente de los diagramas Mermaid."""
    return html.replace('<pre class="mermaid">', '<pre class="mermaid" data-search-exclude>')


def on_post_build(config, **kwargs):
    site = pathlib.Path(config["site_dir"])
    for f in site.rglob("*.map"):
        f.unlink()
    for f in site.rglob("*.js"):
        t = f.read_text(errors="ignore")
        if "sourceMappingURL=" in t:
            f.write_text("\n".join(l for l in t.split("\n") if not l.startswith("//# sourceMappingURL=")))
