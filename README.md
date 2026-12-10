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
├── manifiesto.sha256
└── diagramas.sha256         # Huella de la fuente con la que se generó cada SVG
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

Requisitos: Python 3.12 (`python3.12` en el `PATH`) y Node.js 22 o posterior. `instalar` crea `.venv`, instala las dependencias de `tests/` y el Chromium de Playwright, que también usan las validaciones de Mermaid.

```bash
scripts/portal.sh instalar       # entorno virtual .venv, dependencias de las pruebas y Chromium
scripts/portal.sh servir         # portal en local con recarga: http://127.0.0.1:8000
scripts/portal.sh validar        # integridad, Mermaid, build estricto, enlaces y contenido distribuible
scripts/portal.sh generar        # solo el build estricto (site/)
scripts/portal.sh servir-sitio   # sirve site/ en http://127.0.0.1:8765
scripts/portal.sh probar         # validación funcional con Playwright (con servir-sitio en marcha)
scripts/portal.sh capturas       # capturas reales del portal en revision/capturas
scripts/portal.sh imprimir       # PDF de prueba de F03, F04 y F06 en revision/pdf (evidencia interna)
scripts/portal.sh diagramas      # sincroniza los diagramas de las fichas, regenera sus SVG y el manifiesto
scripts/portal.sh manifiesto     # regenera el manifiesto tras cambiar docs/
```

Para usar otro navegador en las validaciones de Mermaid, define `CHROME_PATH` con su ruta.

### Qué comprueba cada validación

| Script | Comprobación |
|---|---|
| `scripts/integridad.py verificar` | Los ficheros de `docs/` coinciden exactamente con el manifiesto (sin cambios, ausencias ni ficheros no autorizados, ni artefactos del sistema operativo) |
| `scripts/comprobar_mermaid.py --render` | Cada bloque Mermaid de las fichas es idéntico a su `.mmd`. Cada SVG se generó desde la versión actual de su `.mmd`, según la huella de `diagramas.sha256`. Todos los diagramas se generan sin errores de sintaxis con Mermaid CLI |
| `mkdocs build --strict` | Enlaces, anclas y navegación del contenido; cualquier aviso detiene el build |
| `scripts/comprobar_enlaces.py` | Enlaces y anclas del HTML generado |
| `scripts/revisar_distribuible.py` | Revisión de confidencialidad del sitio generado, incluidos el índice del buscador, los SVG, el JavaScript y las imágenes: ficheros no autorizados, referencias internas, rutas locales, credenciales, correos no ficticios, identificadores de infraestructura y recursos externos |
| `tests/validar-portal.mjs` | Carga de todas las páginas, errores JavaScript, recursos externos, diagramas renderizados, índice de contenidos, buscador, visor ampliado por teclado, descargas de SVG, anexos no publicados, salto al contenido, ausencia de desbordamiento en móvil, portada, impresión y enlace al entorno de demostración |

## Edición del contenido

El Markdown de `docs/` es la única fuente. `site/` lo genera el build, no se versiona y no se edita nunca.

1. Arranca el portal con `scripts/portal.sh servir`: cada cambio guardado se ve al momento en http://127.0.0.1:8000.
2. Edita la ficha en `docs/fichas/` (anexos en `docs/anexos/`, portada en `docs/index.md` y `overrides/home.html`).
3. **Diagramas.** Edita el bloque `mermaid` que sigue a `<!-- diagrama: <nombre> -->` en la ficha y ejecuta `scripts/portal.sh diagramas`. El comando copia el bloque a `docs/assets/diagrams/<nombre>.mmd`, regenera solo los SVG que cambiaron y actualiza el manifiesto. Para un diagrama nuevo, añade el marcador con un nombre nuevo y ejecuta el mismo comando.
4. Si cambiaste otros ficheros de `docs/`, regenera el manifiesto con `scripts/portal.sh manifiesto`.
5. Valida con `scripts/portal.sh validar` y, con `scripts/portal.sh servir-sitio` en marcha, ejecuta `scripts/portal.sh probar`.

## Impresión y PDF

Las fichas y los anexos tienen la acción **Imprimir / Guardar PDF**, que abre el diálogo de impresión del navegador. No hay versiones PDF mantenidas aparte: el PDF se genera siempre desde el Markdown publicado, y `.gitignore` excluye los ficheros `*.pdf`.

- **Formato:** A4 vertical con márgenes de 17 × 15 mm. La versión impresa no incluye la navegación, el buscador, los controles de los diagramas ni la propia acción. Las tablas ocupan el ancho completo, repiten su cabecera y no parten filas. El código ajusta las líneas largas y los títulos no quedan solos al final de una página.
- **Identidad:** la primera página lleva el logotipo y la referencia a la documentación técnica. Cada página lleva en la cabecera «ConnectaDona · Documentación técnica» y el título de la ficha, y en el pie la URL de referencia (cuando el sitio se genera con `SITE_URL`) y «Página N de M».
- **Diagramas:** se imprime el SVG pregenerado de cada diagrama, no el render asíncrono de Mermaid. Así se imprime siempre completo y nunca como código fuente. El diagrama solo se reduce si excede la página. Cuando en vertical su texto quedaría demasiado pequeño, el diagrama pasa a una página A4 horizontal junto con su título, el párrafo que lo presenta y su pie. Los diagramas originales no se modifican.

Limitaciones del navegador:

- **Cabecera, pie y páginas horizontales.** Usan las cajas de margen y las páginas con nombre de CSS (`@page`), que funcionan en Chrome y Edge recientes. En Firefox y Safari el contenido se imprime igual, pero sin cabecera, sin pie con numeración y con todos los diagramas en vertical.
- **Encabezados del navegador.** Si en el diálogo de impresión están activados los «Encabezados y pies de página» del propio navegador, se superponen a los del portal. Conviene desactivarlos.
- **Orientación.** El tamaño A4 vertical está fijado por la hoja de estilos, así que el diálogo no ofrece cambiar la orientación.
- **Diagramas más densos.** Algunos, como el de recurso social y tablas asociadas de F04, no ganan lo suficiente en horizontal y se imprimen en vertical con el texto pequeño. Al ser vectoriales, se leen ampliando el PDF; el SVG enlazado en cada pie de figura es la referencia a tamaño completo.

## Publicación y vuelta atrás

- **Publicar:** integra los cambios en `main`. El workflow `.github/workflows/portal.yml` repite todas las validaciones, genera el sitio y lo publica en GitHub Pages. Si una validación falla, no se publica nada. Los *pull requests* solo se validan.
- **Volver a una versión anterior:** haz `git revert` del cambio e intégralo en `main`, o vuelve a ejecutar en *Actions* el workflow de un commit anterior correcto.
- **Retirar la publicación:** pon la variable `PUBLICACION_APROBADA` a `false` y despublica el sitio en *Settings → Pages*.

El detalle de cada caso está en [PUBLICACION.md](PUBLICACION.md).

## Contenido excluido del portal

El esquema físico completo de la base de datos y la especificación OpenAPI completa no forman parte del portal hasta su aprobación expresa, y no están en este repositorio.
