# F02 · Capacidades funcionales

## En resumen

La funcionalidad de ConnectaDona se organiza alrededor del **recurso social**: una ficha estructurada que una entidad crea, prepara en borrador, publica en el catálogo compartido y retira cuando deja de ofrecerse. Alrededor del recurso se sitúan la gestión de entidades y profesionales, la búsqueda, la creación asistida por IA y el asistente Gaia.

Esta ficha describe las capacidades desde el punto de vista de quien usa la plataforma. Su implementación se explica en las fichas [F04](F04-arquitectura-datos.md) (datos), [F05](F05-api-contratos.md) (API) y [F06](F06-inteligencia-artificial.md) (búsqueda e IA).

## Entidades, profesionales, recursos y publicación

Cuatro conceptos organizan la plataforma: quién publica (la entidad), quién trabaja en ella (las profesionales), qué se publica (los recursos) y cómo se comparte (la publicación).

<!-- diagrama: relaciones-funcionales -->
```mermaid
---
title: "Entidades, profesionales, recursos y publicación"
---
flowchart LR
  classDef org fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef pub fill:#e8f4f2,stroke:#0f766e,color:#12302d

  subgraph ENT["Cada entidad"]
    direction TB
    O["<b>Entidad</b><br/>ficha y logo"]:::org
    P["<b>Profesionales</b><br/>coordinadoras y técnicas"]:::org
    D["<b>Recursos en borrador</b><br/>solo visibles para la entidad"]:::org
    O --- P
    P -->|"crean y editan"| D
  end

  subgraph RED["Toda la red"]
    direction TB
    C["<b>Catálogo compartido</b><br/>recursos publicados y vigentes<br/>de todas las entidades"]:::pub
    U["Buscador · Gaia ·<br/>fichas · recursos de interés"]:::pub
    C --> U
  end

  D -->|"publicar"| C
  C -->|"retirar"| D
  ADM(["Administración de la plataforma<br/>alta de entidades y coordinadoras"]) -.-> O
```

*Figura 1. Cada entidad mantiene sus recursos en borrador y los publica en el catálogo compartido de toda la red ([SVG](../assets/diagrams/relaciones-funcionales.svg)).*

- **Entidad.** Organización social de la red, con su ficha (nombre único, descripción, contacto, web y logo). La administración de la plataforma da de alta las entidades.
- **Profesional.** Persona de una entidad, con una cuenta de acceso y un rol en esa entidad (coordinadora o técnica). Cada profesional pertenece a una sola entidad. Las cuentas se crean por invitación: no hay registro abierto.
- **Recurso.** Pertenece siempre a una entidad. Mientras está en borrador, solo lo ven la propia entidad y la administración.
- **Publicación.** Al publicar un recurso, pasa al **catálogo compartido**: lo ven todas las profesionales de la red, aparece en el buscador y en Gaia, y la ficha muestra el logo y el nombre de la entidad que lo ofrece. La entidad propietaria sigue siendo la única que puede modificarlo.

![Ficha de una entidad](../assets/screenshots/organizacion-ficha.png)

*Figura 2. Ficha de una entidad, con su logo, su descripción, su contacto y el acceso a sus recursos publicados (datos de demostración).*

## Perfiles de usuario y responsabilidades

Los permisos combinan un rol de plataforma con un rol dentro de la entidad.

| Funcionalidad | Administración de plataforma | Coordinadora | Técnica |
|---|---|---|---|
| Crear, editar, duplicar, publicar, retirar y eliminar recursos | Cualquier entidad | Su entidad | Su entidad |
| Creación asistida por IA | ✓ | ✓ | ✓ |
| Buscador, fichas publicadas, recursos de interés y Gaia | ✓ | ✓ | ✓ |
| Alta de entidades | ✓ | — | — |
| Editar la ficha y el logo de la entidad | Cualquier entidad | Su entidad | Solo lectura |
| Invitar técnicas y coordinadoras | Cualquier entidad | Su entidad | — |
| Dar de baja profesionales | ✓ | Técnicas de su entidad | — |
| Tablero de actividad | Toda la plataforma | Su entidad | Su entidad |

La interfaz muestra a cada persona solo las acciones que puede hacer, y la API vuelve a comprobar cada permiso ([ficha F07](F07-seguridad-privacidad.md)).

## Gestión del catálogo de recursos

Cada entidad tiene su **catálogo**: la lista de todos sus recursos, en borrador o publicados, con búsqueda por título, filtros, ordenación y las acciones de cada recurso. Un tablero de inicio resume la actividad de la entidad: recursos por estado, recientes y caducados.

![Catálogo de una entidad](../assets/screenshots/catalogo-lista.png)

*Figura 3. Catálogo de la entidad: tipo, modalidad, estado y ubicación de cada recurso (datos de demostración). La columna* Cost *muestra* Gratuïta *en todos los recursos, porque el coste no se registra; SAI indica la admisión de personas en situación administrativa irregular.*

## Creación y edición de recursos

Un recurso se crea **manualmente**, **con IA** a partir de un texto, una web o un PDF, o **duplicando** uno existente, y siempre nace como borrador. La ficha tiene la misma estructura para todas las entidades:

| Bloque | Contenido |
|---|---|
| Identificación | Título, descripción corta y entidad propietaria |
| Descripción | Texto enriquecido (Markdown) con secciones habituales: *Què és*, *Què ofereix*, *A qui s'adreça*, *Com accedir-hi* |
| Clasificación | Tipo de recurso, modalidad y admisión de personas en situación administrativa irregular |
| Acceso | Requisitos y documentación necesaria |
| Fechas | Inicio y fin de la inscripción |
| Contacto | Web, y nombre, email y teléfono del servicio responsable |
| Ubicación | Dirección y punto en el mapa |
| Adjuntos | Hasta 5 ficheros (PDF, imágenes o documentos de texto) |

Un **indicador de calidad** señala qué partes conviene completar; la interfaz no permite publicar mientras falten datos esenciales (la API no aplica esta regla). Un recurso publicado se edita retirándolo, modificándolo como borrador y volviéndolo a publicar.

![Ficha de un recurso publicado](../assets/screenshots/ficha-recurso.png)

*Figura 4. Ficha de un recurso publicado: clasificación, fechas de inscripción, descripción estructurada, entidad organizadora, contacto (difuminado), web y ubicación (datos de demostración).*

## Ciclo de vida y publicación

Un recurso tiene dos estados: **borrador** y **publicado**. Un recurso publicado está **caducado** cuando su fecha límite de inscripción ha pasado: conserva su estado, pero deja de aparecer en el catálogo compartido, en el buscador, en las búsquedas de Gaia y en los recursos de interés.

<!-- diagrama: ciclo-vida-recurso -->
```mermaid
%% ConnectaDona — Ciclo de vida de un recurso social
stateDiagram-v2
  direction LR
  [*] --> DRAFT : crear
  DRAFT --> DRAFT : editar
  DRAFT --> PUBLISHED : publicar
  PUBLISHED --> PUBLISHED : republicar
  PUBLISHED --> DRAFT : retirar
  DRAFT --> Eliminado : eliminar
  Eliminado --> [*]

  state PUBLISHED {
    direction LR
    Vigente --> Caducado : fin de inscripción
  }

  note right of PUBLISHED
    Publicar: fija published_at e indexa el recurso
    para la búsqueda semántica (asíncrono).
    Retirar: lo quita del índice.
    Caducado: el estado guardado sigue siendo PUBLISHED;
    las consultas lo excluyen.
  end note
```

*Figura 5. Estados de un recurso y acciones que los cambian ([SVG](../assets/diagrams/ciclo-vida-recurso.svg)).*

| Acción | Efecto |
|---|---|
| Publicar | Visible para todas las entidades e indexado para la búsqueda |
| Retirar | Vuelve a borrador y sale del catálogo compartido y del índice de búsqueda |
| Eliminar | Solo en borrador: borra el recurso, su ubicación, sus adjuntos y las marcas de interés |

Los recursos publicados se consultan en su ficha, se comparten por enlace, se descargan en PDF y se guardan como **recursos de interés**, una lista personal de cada profesional.

## Clasificación y taxonomías

Los recursos se clasifican con listas cerradas de valores, iguales para todas las entidades, para que se puedan filtrar y comparar.

| Taxonomía | Valores |
|---|---|
| Tipo de recurso | Formación y orientación |
| Modalidad | Presencial, en línea o híbrida |
| Estado | Borrador o publicado; la vigencia se calcula a partir de la fecha límite de inscripción |
| Situación administrativa | El recurso admite o no a personas en situación administrativa irregular |

Al publicar un recurso, la IA genera además una **clasificación derivada** (intención, públicos, necesidades y términos temáticos) que se usa solo para mejorar la búsqueda y no forma parte de la ficha ([ficha F04](F04-arquitectura-datos.md#taxonomías-y-clasificaciones)).

## Búsqueda y descubrimiento

El buscador trabaja sobre el catálogo compartido y combina tres mecanismos:

- **Lenguaje natural:** la profesional describe la situación y los recursos se ordenan por afinidad de significado. El porcentaje de compatibilidad que muestra cada resultado es la similitud entre la consulta y el recurso, no una medida calibrada de adecuación.
- **Filtros estructurados:** tipo, modalidad, entidad, ciudad y situación administrativa.
- **Mapa:** un área dibujada limita los resultados a esa zona.

![Filtro geográfico del buscador](../assets/screenshots/buscador-mapa.png)

*Figura 6. Búsqueda con filtro geográfico: el área dibujada en el mapa limita los resultados (datos de demostración).*

## Creación asistida mediante inteligencia artificial

A partir de un texto, una página web o un PDF, la plataforma propone una ficha completa. La propuesta **no se guarda** hasta que la profesional la revisa, la corrige y añade la ubicación, las fechas y el contacto.

![Revisión de una ficha propuesta por la IA](../assets/screenshots/creacion-ia-revision.png)

*Figura 7. Revisión humana de la ficha propuesta por la IA, con el indicador de calidad (datos de demostración).*

## Asistente Gaia

Gaia es el asistente conversacional de la plataforma, disponible en beta. La profesional describe el caso que acompaña y Gaia le ayuda a ordenarlo y le propone recursos del catálogo publicado, como tarjetas con el motivo por el que encajan. Cada conversación pertenece a la profesional que la inicia y caduca a los 30 días del último mensaje.

![Conversación con Gaia](../assets/screenshots/gaia.png)

*Figura 8. Conversación con Gaia: recursos propuestos como tarjetas, con el motivo por el que encajan (caso y datos ficticios).*

## Alcance funcional

ConnectaDona está especializada en la **gestión y el descubrimiento de recursos sociales**: describir la oferta de una red de entidades, mantenerla vigente y encontrar el recurso adecuado para una necesidad.

La gestión de **expedientes de personas atendidas**, el registro de **intervenciones sociales** y el **seguimiento de casos** pertenecen a un dominio funcional diferente, propio de los sistemas de gestión de entidades. ConnectaDona no guarda datos de personas atendidas ni sus procesos. Esta delimitación define el producto y abre una posible complementariedad con otros sistemas: el sistema que gestiona un caso puede apoyarse en ConnectaDona para conocer y consultar los recursos disponibles, mientras los datos del caso permanecen en su sistema de origen ([ficha F10](F10-interoperabilidad.md)).

