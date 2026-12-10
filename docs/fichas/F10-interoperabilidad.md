# F10 · Interoperabilidad y posibilidades de integración

## En resumen

Esta ficha estudia las posibilidades de interoperabilidad de ConnectaDona con otras plataformas del sector, como los sistemas de gestión de entidades sociales. Plantea tres escenarios en los que las capacidades de ConnectaDona podrían ser útiles para otros sistemas y las cuestiones que conviene resolver conjuntamente antes de concretar cualquiera de ellos.

Los escenarios son **puntos de partida**, no integraciones existentes ni una solución decidida. No presuponen ninguna funcionalidad de otros sistemas: lo que ofrece y necesita cada plataforma se confirmará en la conversación técnica con cada una.

## Punto de partida

ConnectaDona aporta a una posible integración:

- un **catálogo de recursos sociales** de una red de entidades, con fichas de estructura común, taxonomías cerradas e información geográfica ([ficha F04](F04-arquitectura-datos.md));
- una **búsqueda inteligente** que combina recuperación semántica, filtros estructurados y área geográfica ([ficha F06](F06-inteligencia-artificial.md));
- **identificadores estables** (UUID) para recursos y entidades, y marcas de cambio en la base de datos;
- una **API REST documentada con OpenAPI**, que hoy es la de la aplicación web y se autentica con la sesión de una profesional ([ficha F05](F05-api-contratos.md#alcance-para-una-integración));
- una **arquitectura modular** en la que una interfaz para otros sistemas se añadiría como un punto de entrada más, con los mismos casos de uso y políticas de acceso ([ficha F03](F03-arquitectura-software.md)).

En los tres escenarios, el acceso de otro sistema requiere definir antes una identidad propia para ese sistema, con permisos acotados: la sesión de una persona no es un mecanismo adecuado de integración.

## Escenario 1 — Consulta del catálogo de recursos

Otro sistema consulta los recursos sociales publicados en ConnectaDona.

<!-- diagrama: escenario-catalogo -->
```mermaid
---
title: "Escenario 1 · Consulta del catálogo de recursos"
---
flowchart LR
  classDef cd fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef tbd fill:#ffffff,stroke:#0f766e,stroke-width:2px,stroke-dasharray:6 4,color:#12302d
  classDef ext fill:#f4f6f8,stroke:#9aa3ad,color:#2e2230

  X["Otro sistema"]:::ext
  I["Acceso para sistemas<br/>(por definir)"]:::tbd
  C["<b>Catálogo publicado</b><br/>recursos vigentes de todas las entidades<br/>filtros · paginación · ficha completa"]:::cd
  X -.->|"consulta"| I -.-> C
  C -.->|"recursos y entidades"| X
```

*Figura 1. Otro sistema consulta los recursos publicados en ConnectaDona ([SVG](../assets/diagrams/escenario-catalogo.svg)).*

| Aspecto | Descripción |
|---|---|
| **Necesidad que podría resolver** | Que las profesionales que trabajan en otro sistema conozcan la oferta de recursos de la red sin cambiar de aplicación |
| **Capacidades reutilizables** | Catálogo de recursos publicados y vigentes con filtros por tipo, modalidad, ciudad, entidad, situación administrativa y área geográfica; ficha completa de cada recurso y de cada entidad; enlace estable a la ficha en la aplicación web |
| **Información intercambiable** | Recursos publicados (descripción, clasificación, requisitos, documentación, fechas, ubicación y contacto del servicio) y entidades que los ofrecen |
| **Por definir conjuntamente** | Qué recursos y campos se muestran, con qué frecuencia se consultan, cómo se identifica el sistema que consulta y cómo se tratan los contactos de los recursos, que pueden ser nominativos |

## Escenario 2 — Búsqueda inteligente integrada

Otra aplicación aprovecha la búsqueda de ConnectaDona para encontrar recursos a partir de una necesidad.

<!-- diagrama: escenario-busqueda -->
```mermaid
---
title: "Escenario 2 · Búsqueda inteligente integrada"
---
flowchart LR
  classDef cd fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef tbd fill:#ffffff,stroke:#0f766e,stroke-width:2px,stroke-dasharray:6 4,color:#12302d
  classDef ext fill:#f4f6f8,stroke:#9aa3ad,color:#2e2230

  X["Aplicación de otro sistema<br/>describe una necesidad"]:::ext
  I["Acceso para sistemas<br/>(por definir)"]:::tbd
  S["<b>Búsqueda de ConnectaDona</b><br/>recuperación semántica<br/>filtros estructurados · área geográfica"]:::cd
  X -.->|"consulta en lenguaje natural<br/>+ criterios"| I -.-> S
  S -.->|"recursos ordenados por relevancia<br/>con enlace a su ficha"| X
```

*Figura 2. Una aplicación externa aprovecha la búsqueda de ConnectaDona ([SVG](../assets/diagrams/escenario-busqueda.svg)).*

| Aspecto | Descripción |
|---|---|
| **Necesidad que podría resolver** | Encontrar, desde otra aplicación, recursos adecuados para una necesidad descrita con palabras propias, con criterios de ubicación y tipo |
| **Capacidades reutilizables** | Recuperación semántica sobre el catálogo publicado, filtros estructurados y geográficos, puntuación de relevancia y clasificación derivada de cada recurso (intención, públicos y necesidades) |
| **Información intercambiable** | La consulta y sus criterios, en un sentido; los recursos ordenados por relevancia, con enlace a su ficha, en el otro |
| **Por definir conjuntamente** | Qué información de la necesidad se envía (sin datos identificativos de personas atendidas), cómo se presentan los resultados, qué volumen de consultas se espera y cómo se mide su calidad. Cada búsqueda consume el proveedor de IA, por lo que el uso necesita límites acordados. La búsqueda es una línea activa de desarrollo, y su comportamiento puede mejorar entre versiones |

## Escenario 3 — Intercambio de información

Ambas plataformas comparten o sincronizan información sobre recursos y organizaciones.

<!-- diagrama: escenario-intercambio -->
```mermaid
---
title: "Escenario 3 · Intercambio de información"
---
flowchart LR
  classDef cd fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef tbd fill:#ffffff,stroke:#0f766e,stroke-width:2px,stroke-dasharray:6 4,color:#12302d
  classDef ext fill:#f4f6f8,stroke:#9aa3ad,color:#2e2230

  CD["<b>ConnectaDona</b><br/>recursos · entidades<br/>identificadores estables"]:::cd
  M["Correspondencia de modelos<br/>propiedad de cada dato<br/>forma de actualización<br/>(por definir)"]:::tbd
  X["Otro sistema<br/>organizaciones · servicios"]:::ext
  CD <-.-> M <-.-> X
```

*Figura 3. Compartir o sincronizar información sobre recursos y organizaciones entre plataformas ([SVG](../assets/diagrams/escenario-intercambio.svg)).*

| Aspecto | Descripción |
|---|---|
| **Necesidad que podría resolver** | Evitar que la misma información sobre organizaciones o servicios se mantenga por duplicado en dos plataformas |
| **Capacidades reutilizables** | Identificadores UUID estables; nombre de entidad único y normalizado, útil para emparejar organizaciones; fechas de publicación y, en la base de datos, de modificación y número de versión. Hoy no hay un mecanismo para notificar cambios a otros sistemas (los eventos de dominio son internos de la API), y la creación de recursos desde otro sistema requeriría una identidad propia para ese sistema |
| **Información intercambiable** | Recursos y sus entidades; taxonomías, mediante una tabla de correspondencia. Los datos de profesionales solo con una base legal y una finalidad definidas. Las conversaciones de Gaia no se consideran datos de intercambio |
| **Por definir conjuntamente** | Qué plataforma es la referencia de cada dato, en qué sentido fluye la información, con qué frecuencia se actualiza y cómo se identifican y concilian los registros de ambas. Hoy la API no expone las fechas de modificación ni notifica los cambios a otros sistemas, y las bajas son borrados sin evento asociado |

## Cuestiones para definir conjuntamente

Antes de concretar cualquier escenario, conviene acordar conjuntamente estas cuestiones:

| Cuestión | Preguntas de partida |
|---|---|
| **Casos de uso prioritarios** | ¿Qué escenario tiene más valor para las entidades usuarias? ¿Cuál conviene explorar primero? |
| **Información que necesita cada plataforma** | ¿Qué datos necesita cada una de la otra, y con qué nivel de detalle? |
| **Correspondencia entre modelos de datos** | ¿Cómo se corresponden recurso, entidad y taxonomías con los conceptos del otro sistema? |
| **Propiedad y responsabilidad sobre los datos** | ¿Qué plataforma es la referencia de cada tipo de información y quién responde de su calidad? |
| **Identificación de registros** | ¿Cómo se relacionan los registros de ambas plataformas y cómo se emparejan los que ya existen? |
| **Autenticación entre sistemas** | ¿Qué mecanismos admiten ambas partes para identificar a un sistema y acotar sus permisos? ConnectaDona usa cuentas propias, sin inicio de sesión único ni federación de identidad ([F05](F05-api-contratos.md#alcance-para-una-integración), [F07](F07-seguridad-privacidad.md#consideraciones-para-una-integración)) |
| **Seguridad y privacidad** | ¿Qué datos personales intervienen, con qué base legal y qué papel tiene cada parte en su tratamiento? ([F07](F07-seguridad-privacidad.md)) |
| **Dirección del intercambio** | ¿ConnectaDona solo ofrece información o también debería recibirla de otros sistemas (por ejemplo, organizaciones)? |
| **Actualización y sincronización** | ¿Basta con consultar bajo demanda o hace falta mantener copias? ¿Con qué frecuencia y cómo se tratan las bajas? |
| **Requisitos operativos** | ¿Qué disponibilidad, volumen, soporte y entorno de pruebas necesita la integración? ([ficha F09](F09-infraestructura-devops.md#evolución-operativa-y-requisitos-de-integración)) |

