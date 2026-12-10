# Publicación en GitHub Pages

El portal se publica como sitio de proyecto de GitHub Pages: `https://<organización>.github.io/connectadona-docs/`. Lo construye y publica el workflow `.github/workflows/portal.yml` con las acciones oficiales de GitHub Pages. Nunca se suben ficheros HTML generados al repositorio.

## Requisitos de la plataforma

- Con el plan gratuito de GitHub, GitHub Pages solo publica desde **repositorios públicos**, y el sitio es **accesible para cualquiera**. Restringir el acceso requiere GitHub Enterprise Cloud.
- Antes de hacer público el repositorio, comprueba que no contiene nada que no deba publicarse: `scripts/portal.sh validar` revisa el sitio generado, y `.gitignore` excluye el sitio, los resultados de revisión, los ficheros SQL y las especificaciones OpenAPI.

## Cómo funciona el workflow

| Evento | Qué hace |
|---|---|
| *Pull request* | Valida: integridad documental, diagramas Mermaid, `mkdocs build --strict`, enlaces, contenido distribuible y validación funcional con Playwright sobre la ruta `/<repositorio>/` |
| *Push* a `main` | Lo mismo y, si la variable del repositorio `PUBLICACION_APROBADA` vale `true`, publica el sitio en GitHub Pages |
| Ejecución manual | Valida y, en `main` con la publicación aprobada, publica |

Si una validación falla, no se publica nada.

## Primera publicación (requiere aprobación expresa)

> Completada el 10 de diciembre de 2026: el repositorio es público, Pages publica desde GitHub Actions y `PUBLICACION_APROBADA` vale `true`. Siguen pendientes los revisores obligatorios y la protección de `main` (pasos 4 y 5).

1. Configura en este repositorio una identidad de autor que no exponga datos personales (por ejemplo, la dirección *noreply* de GitHub: `git config user.email "<id>+<usuario>@users.noreply.github.com"`) y comprueba el autor antes del primer *push*: el historial de un repositorio público es visible de forma permanente.
2. Crea el repositorio `connectadona-docs` en la organización y sube la rama `main`.
3. En *Settings → Pages*, elige **Source: GitHub Actions**.
4. En *Settings → Environments → github-pages*, limita los despliegues a la rama `main` y **añade revisores obligatorios**: cada publicación queda pendiente de aprobación.
5. Protege la rama `main` (*Settings → Rules*): cambios solo por *pull request*, con revisión y con la validación del workflow superada. Añade un fichero `CODEOWNERS` que exija revisión para `.github/`, `scripts/` y `docs/`.
6. Comprueba en *Actions* que la validación pasa en `main`.
7. **Solo tras la aprobación de la publicación**: en *Settings → Secrets and variables → Actions → Variables*, crea `PUBLICACION_APROBADA = true`.
8. Para permitir la indexación por buscadores, crea además `PORTAL_INDEXABLE = true`. Mientras no exista, las páginas llevan `noindex`.
9. Ejecuta el workflow en `main` (*Run workflow*) o integra un cambio. La URL publicada aparece en el entorno `github-pages`.

## Publicar cambios

1. Rama de trabajo → cambios en `docs/` → `scripts/portal.sh diagramas` si cambió algún diagrama, o `scripts/portal.sh manifiesto` → `scripts/portal.sh validar`.
2. *Pull request* a `main`: la CI valida.
3. Al integrar en `main`, la CI vuelve a validar y publica.

## Vuelta atrás (rollback)

GitHub Pages sirve el último artefacto desplegado. Para volver a una versión anterior:

- **Revertir el cambio (recomendado).** `git revert <commit>` en una rama, *pull request* e integración en `main`. La CI publica el estado anterior con todas las validaciones.
- **Volver a desplegar un commit anterior.** En *Actions*, abre la ejecución correcta del workflow en el commit deseado y pulsa *Re-run all jobs*. Se reconstruye y publica ese commit.
- **Retirar la publicación de inmediato.** Pon `PUBLICACION_APROBADA` a `false` (detiene futuras publicaciones; conviene dejarla así mientras no se esté publicando) y, en *Settings → Pages*, despublica el sitio (*Unpublish site*). Si el problema es de confidencialidad, retira además el contenido del historial del repositorio y valora las copias que puedan haber quedado en cachés o buscadores.

## Comprobaciones antes de aprobar la publicación

- [ ] Revisión humana del contenido de las diez fichas y de la página de inicio.
- [ ] `scripts/portal.sh validar` sin errores, y `scripts/portal.sh probar` superado.
- [ ] Ningún anexo pendiente de autorización en el repositorio (esquema SQL, OpenAPI completa).
- [ ] Repositorio creado desde este proyecto, sin historial previo, y con la identidad de autor revisada.
- [ ] Revisores obligatorios en `github-pages` y protección de `main` activados.
