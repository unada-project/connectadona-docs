# AGENTS.md — Portal de documentación de ConnectaDona

Instrucciones para cualquier persona o agente que trabaje en este repositorio. `CLAUDE.md` remite a este archivo.

## Qué es

Portal estático (MkDocs + Material) con la documentación técnica de ConnectaDona. El Markdown de `docs/` es la única fuente de verdad. El sitio se publica en GitHub Pages y es **público**: todo lo que entra en `docs/` puede verlo cualquiera.

## Reglas

1. **Contenido público.** No incluir informes internos, hallazgos de seguridad, detalles explotables, configuraciones sensibles de infraestructura, credenciales, datos personales reales, rutas locales ni referencias a evidencias privadas.
2. **Anexos pendientes.** El esquema físico SQL y la especificación OpenAPI completa no se añaden al repositorio sin aprobación expresa.
3. **Datos ficticios.** Ejemplos y capturas solo con datos de demostración; los contactos se difuminan.
4. **Diagramas.** Cada bloque `mermaid` va precedido de `<!-- diagrama: nombre -->` y es idéntico a `docs/assets/diagrams/nombre.mmd`; tras cambiarlo, regenerar su SVG.
5. **No editar `site/`.** Lo genera el build; no se versiona.
6. **Antes de integrar:** `scripts/portal.sh manifiesto` (si cambió `docs/`) y `scripts/portal.sh validar`.
7. **Publicación.** Solo mediante el workflow y con `PUBLICACION_APROBADA=true` (ver `PUBLICACION.md`). Nada de despliegues manuales.
8. **Idioma.** Castellano. La interfaz de la aplicación está en catalán: sus pantallas se citan en cursiva.

## Estilo

- Presente descriptivo: lo que la plataforma hace en la versión de referencia.
- Separar lo existente de lo experimental o en desarrollo; no prometer capacidades.
- Sin narrativa histórica ni tono de auditoría.
