---
template: home.html
title: Inicio
hide:
  - navigation
  - toc
---

<div class="cd-home" markdown>

## Visión general { #vision-general }

ConnectaDona combina cuatro capacidades sobre una misma base técnica. El catálogo de recursos sociales es el centro: la búsqueda y la inteligencia artificial trabajan sobre él, y su estructura de datos es la base para el intercambio con otros sistemas.

<div class="cd-capabilities" markdown>

<div class="cd-capability" markdown>
<span class="cd-capability__label">Gestión colaborativa de recursos sociales</span>

Fichas con estructura común, ciclo de vida editorial y un catálogo compartido por todas las entidades de la red.
</div>

<div class="cd-capability" markdown>
<span class="cd-capability__label">Descubrimiento inteligente</span>

Búsqueda en lenguaje natural sobre el catálogo publicado, combinada con filtros estructurados y un área del mapa.
</div>

<div class="cd-capability" markdown>
<span class="cd-capability__label">Inteligencia artificial</span>

Incorporación asistida de recursos a partir de textos, webs o PDF, siempre con revisión humana, y el asistente conversacional Gaia.
</div>

<div class="cd-capability" markdown>
<span class="cd-capability__label">Base para la interoperabilidad</span>

Datos estructurados e identificadores estables. La API actual es la de la aplicación web; una interfaz para otros sistemas está por definir.
</div>

</div>

<p class="cd-capabilities__base">Base técnica común: monolito modular con arquitectura hexagonal · PostgreSQL con pgvector y PostGIS · políticas de acceso por entidad · pruebas automáticas en integración continua · AWS y Terraform</p>

## Explorar la documentación { #explorar }

<div class="cd-explore" markdown>

<span class="cd-explore__code">F01 · F02</span>
[Producto y funcionalidades](fichas/F01-vision-producto.md){ .cd-explore__title }
Qué es ConnectaDona, a quién se dirige, un caso de uso completo y las capacidades funcionales.
{ .cd-explore__item }

<span class="cd-explore__code">F03</span>
[Arquitectura de software](fichas/F03-arquitectura-software.md){ .cd-explore__title }
Vistas C4, monolito modular hexagonal, módulos, eventos de dominio y frontend.
{ .cd-explore__item }

<span class="cd-explore__code">F04</span>
[Modelo de datos](fichas/F04-arquitectura-datos.md){ .cd-explore__title }
Entidades, relaciones y cardinalidades, un recurso de ejemplo y datos intercambiables.
{ .cd-explore__item }

<span class="cd-explore__code">F05</span>
[API y contratos](fichas/F05-api-contratos.md){ .cd-explore__title }
API REST, autenticación, operaciones por capacidad, ejemplos y alcance para una integración.
{ .cd-explore__item }

<span class="cd-explore__code">F06</span>
[Inteligencia artificial y búsqueda](fichas/F06-inteligencia-artificial.md){ .cd-explore__title }
Motor de búsqueda semántica, incorporación asistida de recursos y asistente Gaia.
{ .cd-explore__item }

<span class="cd-explore__code">F07</span>
[Seguridad y privacidad](fichas/F07-seguridad-privacidad.md){ .cd-explore__title }
Autenticación, políticas de acceso, separación entre entidades, auditoría y datos personales.
{ .cd-explore__item }

<span class="cd-explore__code">F08</span>
[Quality Engineering](fichas/F08-quality-engineering.md){ .cd-explore__title }
Estrategia de pruebas, tipos de prueba, resultados verificados e integración continua.
{ .cd-explore__item }

<span class="cd-explore__code">F09</span>
[Infraestructura y DevOps](fichas/F09-infraestructura-devops.md){ .cd-explore__title }
AWS, contenedores, Terraform, entornos, despliegue y evolución operativa.
{ .cd-explore__item }

<span class="cd-explore__code">F10</span>
[Interoperabilidad](fichas/F10-interoperabilidad.md){ .cd-explore__title }
Tres escenarios de integración y las cuestiones que conviene definir conjuntamente.
{ .cd-explore__item }

</div>

## Recorridos de lectura { #recorridos-recomendados }

Cada ficha se puede leer de forma independiente. Según el perfil, este orden ayuda a empezar:

<div class="cd-routes" markdown>

**Dirección y responsables de producto** [F01](fichas/F01-vision-producto.md) → [F02](fichas/F02-capacidades-funcionales.md) → [F10](fichas/F10-interoperabilidad.md)
{ .cd-route }

**Arquitectos y desarrolladores** [F03](fichas/F03-arquitectura-software.md) → [F04](fichas/F04-arquitectura-datos.md) → [F05](fichas/F05-api-contratos.md) → [F06](fichas/F06-inteligencia-artificial.md) → [F10](fichas/F10-interoperabilidad.md)
{ .cd-route }

**Responsables de tecnología y operaciones** [F07](fichas/F07-seguridad-privacidad.md) → [F08](fichas/F08-quality-engineering.md) → [F09](fichas/F09-infraestructura-devops.md)
{ .cd-route }

</div>

## Evolución de la plataforma { #evolucion }

Dos capacidades son líneas activas de desarrollo. La documentación describe su comportamiento actual e identifica por separado lo que está en desarrollo.

<div class="cd-evolution" markdown>

<div markdown>
**Motor de búsqueda inteligente.** Es una de las principales líneas de evolución tecnológica. Trabaja en estrategias de búsqueda vectorial e híbrida, que combinan relevancia semántica, coincidencia textual, criterios estructurados, taxonomías e información geográfica, y en la evaluación sistemática de los resultados. Se concibe como una capacidad transversal al servicio del buscador, de Gaia y de futuras integraciones. Hoy la aplicación usa la recuperación semántica con filtros; la búsqueda híbrida es experimental. [Ver F06](fichas/F06-inteligencia-artificial.md#motor-de-búsqueda-inteligente)
</div>

<div markdown>
**Asistente Gaia.** Disponible en beta como asistente conversacional para orientar casos hacia recursos del catálogo. Su evolución lo orienta hacia una capa de asistencia inteligente transversal a la plataforma, capaz de adaptarse a distintas necesidades, contextos, perfiles y casos de uso. [Ver F06](fichas/F06-inteligencia-artificial.md#evolución-de-gaia)
</div>

</div>

## Alcance documental { #alcance }

<div class="cd-scope" markdown>

Esta documentación describe la versión técnica de ConnectaDona validada en preproducción el 7 de diciembre de 2026 (backend `b29c3c0`, frontend `ce06537`). Las funcionalidades experimentales y las líneas de desarrollo activo se identifican expresamente.

La aplicación está disponible en [app.connectadona.org](https://app.connectadona.org); el acceso requiere una cuenta creada por invitación.

Las capturas y los ejemplos usan datos ficticios.

</div>

</div>
