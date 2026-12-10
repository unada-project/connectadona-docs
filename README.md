# ConnectaDona · Portal de documentación técnica

Portal estático con la documentación técnica de ConnectaDona: arquitectura, capacidades e interoperabilidad. Se genera con [MkDocs](https://www.mkdocs.org/) y [Material for MkDocs](https://squidfunk.github.io/mkdocs-material/) a partir de ficheros Markdown, que son la única fuente de verdad, y se publica en GitHub Pages mediante GitHub Actions.

## Contenido

```text
connectadona-docs/
├── docs/                    # Fuente del portal (lo único que se publica)
│   ├── index.md             # Página de inicio (plantilla overrides/home.html)
│   ├── fichas/              # F01–F10
│   ├── anexos/              # Anexos autorizados (diccionario de datos)
│   └── assets/
│       ├── diagrams/        # Fuentes Mermaid (.mmd, no se publican) y SVG
│       ├── screenshots/     # Capturas de la aplicación con datos ficticios
│       ├── branding/        # Logotipo, favicon y tipografías (OFL)
│       ├── stylesheets/     # portal.css
│       └── javascripts/     # portal.js, tema de Mermaid y Mermaid alojado localmente
├── overrides/               # Plantillas de Material (inicio, cabecera, pie)
├── scripts/                 # Validaciones, manifiesto, hooks y comandos
├── tests/                   # Validación funcional y capturas con Playwright
├── .github/workflows/       # CI/CD: validación y publicación en GitHub Pages
├── mkdocs.yml
├── requirements.txt         # Dependencias Python fijadas
├── MANIFIESTO.md            # Ficheros autorizados de docs/ con su huella
└── manifiesto.sha256
```

## Tecnologías

| Componente | Versión |
|---|---|
| Python | 3.12 (Material requiere 3.11 o superior) |
| MkDocs | 1.6.1 |
| Material for MkDocs | 9.8.2 |
| pymdown-extensions | 13.1.2 |
| Mermaid (alojado en el portal) | 11.17.2 |
| Mermaid CLI (validación y SVG) | 11.4.2 |
| Node.js (pruebas) | 22 |
| Playwright (pruebas) | 1.61.1 |

Todas las versiones están fijadas en `requirements.txt` y `tests/package-lock.json`. El portal no carga recursos de terceros: Mermaid y las tipografías se sirven desde el propio sitio.

## Comandos

```bash
scripts/portal.sh instalar       # entorno virtual .venv y dependencias de las pruebas
scripts/portal.sh servir         # portal en local con recarga: http://127.0.0.1:8000
scripts/portal.sh validar        # integridad, Mermaid, build estricto, enlaces y contenido distribuible
scripts/portal.sh generar        # solo el build estricto (site/)
scripts/portal.sh servir-sitio   # sirve site/ en http://127.0.0.1:8765
scripts/portal.sh probar         # validación funcional con Playwright (con servir-sitio en marcha)
scripts/portal.sh capturas       # capturas reales del portal en revision/capturas
scripts/portal.sh manifiesto     # regenera el manifiesto tras cambiar docs/
```

Para validar los diagramas en local con el Chrome instalado: `CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" scripts/portal.sh validar`.

### Qué comprueba cada validación

| Script | Comprobación |
|---|---|
| `scripts/integridad.py verificar` | Los ficheros de `docs/` coinciden exactamente con el manifiesto (sin cambios, ausencias ni ficheros no autorizados, ni artefactos del sistema operativo) |
| `scripts/comprobar_mermaid.py --render` | Cada bloque Mermaid de las fichas es idéntico a su `.mmd`, cada `.mmd` tiene su SVG y todos se generan sin errores con Mermaid CLI. Con `--actualizar` regenera los SVG |
| `mkdocs build --strict` | Enlaces, anclas y navegación del contenido; cualquier aviso detiene el build |
| `scripts/comprobar_enlaces.py` | Enlaces y anclas del HTML generado |
| `scripts/revisar_distribuible.py` | Revisión de confidencialidad del sitio generado, incluidos el índice del buscador, los SVG, el JavaScript y las imágenes: ficheros no autorizados, referencias internas, rutas locales, credenciales, correos no ficticios, identificadores de infraestructura y recursos externos |
| `tests/validar-portal.mjs` | Carga de todas las páginas, errores JavaScript, recursos externos, diagramas renderizados, índice de contenidos, buscador, visor ampliado por teclado, descargas de SVG, anexos no publicados, salto al contenido y ausencia de desbordamiento en móvil |

## Edición del contenido

1. Edita el Markdown en `docs/`. Para un diagrama, edita su fuente en `docs/assets/diagrams/<nombre>.mmd` y copia el mismo contenido en el bloque `mermaid` que sigue a `<!-- diagrama: <nombre> -->` en la ficha.
2. Regenera los SVG si cambió algún diagrama: `.venv/bin/python scripts/comprobar_mermaid.py --render --actualizar`.
3. Regenera el manifiesto: `scripts/portal.sh manifiesto`.
4. Valida: `scripts/portal.sh validar`.

No se edita nunca `site/`: lo genera el build.

## Publicación

El procedimiento de publicación, la primera activación y la vuelta atrás están en [PUBLICACION.md](PUBLICACION.md).

## Contenido excluido del portal

El esquema físico completo de la base de datos y la especificación OpenAPI completa no forman parte del portal hasta su aprobación expresa, y no están en este repositorio.
