# F03 · Arquitectura de software

## En resumen

ConnectaDona tiene tres piezas desplegables: una **aplicación web** de una sola página (SPA) en React, una **API** en Java con Spring Boot y una **base de datos** PostgreSQL con extensiones vectoriales y geográficas. La API es un **monolito modular** que aplica **arquitectura hexagonal**: el dominio y los casos de uso no dependen de la base de datos ni de los proveedores externos, que se conectan mediante puertos y adaptadores.

Los diagramas siguen los niveles del modelo C4, de lo general a lo concreto, y cada pieza conserva el mismo nombre en todas las fichas.

## Arquitectura general

La arquitectura se presenta en dos niveles del modelo C4: primero, la plataforma en su entorno; después, las piezas que la componen.

### Contexto (C4, nivel 1)

Quién usa ConnectaDona y con qué servicios externos se comunica.

<!-- diagrama: c4-contexto -->
```mermaid
---
title: "Nivel 1 · Contexto: quién usa ConnectaDona y con qué sistemas habla"
---
%% ConnectaDona — C4 nivel 1 (contexto)
flowchart TB
  classDef person fill:#6b2a6a,stroke:#4a1a49,color:#ffffff
  classDef system fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef ext fill:#f4f6f8,stroke:#9aa3ad,color:#2e2230

  T(["<b>Técnica</b><br/>mantiene el catálogo de su entidad,<br/>busca recursos y usa Gaia"]):::person
  C(["<b>Coordinadora</b><br/>lo mismo, más la ficha de la entidad<br/>y el equipo"]):::person
  A(["<b>Administración de plataforma</b><br/>da de alta entidades y gestiona<br/>todas"]):::person

  CD["<b>ConnectaDona</b><br/>catálogo compartido de recursos sociales,<br/>búsqueda en lenguaje natural y asistente Gaia"]:::system

  OAI["<b>OpenAI</b><br/>modelos de lenguaje y embeddings"]:::ext
  CLD["<b>Cloudinary</b><br/>adjuntos de los recursos<br/>y logos de las entidades"]:::ext
  RS["<b>Resend</b><br/>correo: invitaciones y<br/>recuperación de acceso"]:::ext
  MAP["<b>CartoCiudad · IGN · CARTO</b><br/>geocodificación y capas de mapa"]:::ext

  T -->|"usa"| CD
  C -->|"usa"| CD
  A -->|"usa"| CD
  CD -->|"genera propuestas, clasifica,<br/>vectoriza y conversa"| OAI
  CD -->|"guarda y sirve ficheros"| CLD
  CD -->|"envía correos"| RS
  CD -->|"busca direcciones y<br/>muestra mapas"| MAP
```

*Figura 1. Quién usa ConnectaDona y con qué servicios externos se comunica ([SVG](../assets/diagrams/c4-contexto.svg)).*

### Contenedores (C4, nivel 2)

Las tres piezas que se despliegan y cómo se comunican entre sí y con los servicios externos.

<!-- diagrama: c4-contenedores -->
```mermaid
---
title: "Nivel 2 · Contenedores: las piezas que se despliegan"
---
%% ConnectaDona — C4 nivel 2 (contenedores)
flowchart LR
  classDef person fill:#6b2a6a,stroke:#4a1a49,color:#ffffff
  classDef cont fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef ext fill:#f4f6f8,stroke:#9aa3ad,color:#2e2230

  U(["<b>Profesionales</b><br/>técnica · coordinadora ·<br/>administración de plataforma"]):::person

  subgraph CD["ConnectaDona"]
    direction LR
    W["<b>Aplicación web</b><br/>React 19 + TypeScript (SPA)<br/>interfaz en catalán"]:::cont
    API["<b>API</b><br/>Java 21 + Spring Boot 3.5<br/>monolito modular"]:::cont
    DB[("<b>Base de datos</b><br/>PostgreSQL 17<br/>pgvector · PostGIS")]:::cont
    W -->|"REST + SSE (JSON)<br/>token JWT"| API
    API -->|"JDBC"| DB
  end

  subgraph EXTAPI["Servicios externos usados por la API (HTTPS)"]
    direction TB
    CLD["<b>Cloudinary</b><br/>adjuntos y logos"]:::ext
    OAI["<b>OpenAI</b><br/>lenguaje y embeddings"]:::ext
    RS["<b>Resend</b><br/>correo"]:::ext
  end

  MAP["<b>CartoCiudad · IGN · CARTO</b><br/>geocodificación y capas de mapa"]:::ext

  U -->|"HTTPS"| W
  API --> EXTAPI
  W -.->|"HTTPS, desde el navegador"| MAP
  W -.->|"descarga de logos y adjuntos<br/>(URL públicas)"| CLD
```

*Figura 2. Las tres piezas que se despliegan, cómo se comunican y qué servicios externos usa cada una ([SVG](../assets/diagrams/c4-contenedores.svg)).*

| Contenedor | Responsabilidad | Comunicación |
|---|---|---|
| Aplicación web | Interfaz de usuaria. Se ejecuta íntegramente en el navegador y se publica como ficheros estáticos | REST/JSON con la API, con un token JWT en cada petición; *streaming* con Server-Sent Events (SSE) para Gaia |
| API | Reglas de negocio, autorización, búsqueda, IA, ficheros y correo | Base de datos por JDBC; OpenAI, Cloudinary y Resend por HTTPS |
| Base de datos | Datos de negocio, índice vectorial, geometrías y auditoría | Accedida solo por la API |

El navegador no llama a los proveedores de IA ni de correo: todo pasa por la API. Carga directamente la geocodificación de direcciones y las capas del mapa, y descarga los logos y los adjuntos desde las URL públicas del servicio de ficheros, después de que la API autorice el acceso a los adjuntos.

## Ecosistema de aplicaciones y repositorios

El código de la plataforma se reparte en cuatro repositorios, uno por pieza o responsabilidad.

| Repositorio | Contenido |
|---|---|
| `backend-core` | API: código, migraciones de base de datos, pruebas, imagen Docker y flujos de CI y de despliegue a preproducción |
| `frontend-core` | Aplicación web: código, pruebas, catálogo de componentes (Storybook) y flujos de CI y de despliegue a preproducción |
| `infrastructure` | Infraestructura de producción en Terraform y su validación en CI |
| `qa` | Pruebas funcionales de extremo a extremo por rol, que levantan el sistema completo ([ficha F08](F08-quality-engineering.md)) |

El sitio web informativo público de ConnectaDona tiene sus propios repositorios y queda fuera del alcance de esta documentación.

## Monolito modular y arquitectura hexagonal

La API es una única aplicación Spring Boot, empaquetada en una imagen de contenedor. Internamente se divide en dos capas de código:

- **`modules/`: el dominio.** Un módulo por concepto de negocio, cada uno con su modelo, sus casos de uso, sus puertos y sus adaptadores.
- **`apps/`: los puntos de entrada.** Controladores REST, DTO y consultas pensadas para cada pantalla de la aplicación web (`apps/backoffice` y `apps/resources`). Esta capa funciona como un *backend for frontend* (BFF).

<!-- diagrama: backend-modulos -->
```mermaid
---
title: "Nivel 3 · Componentes de la API: módulos, puertos y adaptadores"
---
%% ConnectaDona — C4 nivel 3 (componentes de la API)
flowchart TB
  classDef cont fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef ext fill:#f4f6f8,stroke:#9aa3ad,color:#2e2230
  W(["Aplicación web"]):::cont

  subgraph IN["Entrada · apps/"]
    direction LR
    SEC["<b>Seguridad</b><br/>JWT · rol global<br/>rol en la entidad"]
    CTRL["<b>Controladores</b><br/>REST y SSE<br/>backoffice · resources"]
    READ["<b>Lecturas</b><br/>SQL optimizado<br/>publicados · favoritos"]
    SEC ~~~ CTRL ~~~ READ
  end

  subgraph MOD["Módulos de negocio · modules/"]
    direction LR
    M0["<b>Acceso</b><br/>políticas por rol,<br/>entidad y objeto"]
    M1["Cuentas"]
    M2["Entidades"]
    M3["Pertenencias"]
    M4["<b>Recursos sociales</b><br/>eventos: publicar · retirar"]
    M5["Recursos de interés"]
    M6["Asistente Gaia"]
    M0 ~~~ M1 ~~~ M2 ~~~ M3 ~~~ M4 ~~~ M5 ~~~ M6
  end

  subgraph OUT["Adaptadores de salida · infrastructure/"]
    direction LR
    A1["Persistencia JPA"]
    A2["Índice vectorial<br/>pgvector"]
    A3["IA · Spring AI"]
    A4["Ficheros e<br/>imágenes públicas"]
    A5["Correo"]
    A1 ~~~ A2 ~~~ A3 ~~~ A4 ~~~ A5
  end

  subgraph EXT["Fuera de la API"]
    direction LR
    DB[("Base de datos<br/>PostgreSQL 17")]:::cont
    OAI["OpenAI"]:::ext
    CLD["Cloudinary"]:::ext
    RS["Resend"]:::ext
    DB ~~~ OAI ~~~ CLD ~~~ RS
  end

  W --> IN --> MOD --> OUT --> EXT
```

*Figura 3. Componentes de la API (C4, nivel 3): entrada, módulos de negocio, adaptadores de salida y servicios externos ([SVG](../assets/diagrams/backend-modulos.svg)).*

Separar el dominio de los puntos de entrada permite añadir un cliente nuevo como otro punto de entrada que reutiliza los mismos casos de uso y las mismas políticas de acceso. La separación entre módulos se apoya en la organización del código y en las interfaces; es una convención, sin verificación automática.

## Dominios y responsabilidades

Cada módulo de la API corresponde a un concepto de negocio y es responsable de sus reglas.

| Módulo | Responsabilidad |
|---|---|
| Acceso (`access`) | Políticas de acceso: qué puede hacer cada rol, en qué entidad y sobre qué tipo de objeto, con denegación por defecto |
| Cuentas (`accounts`) | Cuentas, autenticación, emisión de tokens, cambio y recuperación de contraseña, enlaces de un solo uso |
| Entidades (`organizations`) | Entidades sociales, su ficha y su logo |
| Pertenencias (`memberships`) | Pertenencia de cada profesional a su entidad y su rol en ella |
| Recursos sociales (`social_resources`) | Catálogo: ciclo de vida, ubicación, adjuntos, publicación, indexación y búsqueda semántica y geográfica |
| Recursos de interés (`resource_favorites`) | Lista personal de recursos guardados por cada profesional |
| Asistente (`assistant`) | Conversaciones con Gaia, su memoria, su caducidad y sus herramientas de consulta del catálogo |

Los conceptos del dominio (entidad, pertenencia, recurso, publicación, vigencia) tienen el mismo significado en el código, en la API y en la base de datos ([ficha F04](F04-arquitectura-datos.md)).

## Puertos y adaptadores

Cada caso de uso se expone como una interfaz (puerto de entrada), y cada dependencia externa, como un puerto de salida con uno o varios adaptadores. El adaptador se elige por configuración.

| Puerto de salida | Adaptadores | Uso |
|---|---|---|
| Persistencia | JPA / Hibernate y SQL nativo | Todos los módulos |
| Índice vectorial | pgvector | Búsqueda semántica |
| Modelos de lenguaje y *embeddings* | OpenAI, mediante Spring AI | Clasificación, vectorización, creación asistida y Gaia |
| Extracción de contenido | Apache PDFBox (PDF) y jsoup (páginas web) | Creación asistida |
| Ficheros e imágenes públicas | Cloudinary; disco local, solo en desarrollo | Adjuntos de recursos y logos de entidades |
| Correo | Resend; registro en el log, para desarrollo | Invitaciones, recuperación de acceso y avisos |

Cambiar de proveedor de ficheros o de correo supone escribir un adaptador nuevo, sin tocar los casos de uso. El acceso a los modelos de IA pasa por las abstracciones de Spring AI. El generador de propuestas usa la salida estructurada de OpenAI.

## Eventos de dominio y comunicación entre componentes

El agregado *Recurso* registra un evento de dominio cuando cambia su estado de publicación. Tras guardar el cambio, el caso de uso entrega los eventos a un **bus de eventos interno** (`EventBus`, implementado sobre el mecanismo de eventos de Spring). Los componentes interesados los reciben sin que el caso de uso los conozca.

<!-- diagrama: eventos-dominio -->
```mermaid
---
title: "Comunicación entre componentes: eventos de dominio al publicar un recurso"
---
flowchart LR
  classDef comp fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef store fill:#e8f4f2,stroke:#0f766e,color:#12302d
  classDef ext fill:#f4f6f8,stroke:#9aa3ad,color:#2e2230

  UC["<b>Caso de uso</b><br/>publicar recurso"]:::comp
  AG["<b>Agregado Recurso</b><br/>cambia de estado y<br/>registra el evento"]:::comp
  BUS["<b>Bus de eventos</b><br/>interno de la API<br/>(Spring)"]:::comp
  L1["<b>Registro de actividad</b><br/>síncrono, misma petición"]:::comp
  L2["<b>Indexación</b><br/>asíncrona, tras responder"]:::comp
  DB[("Base de datos<br/>recurso · audit.activity_log")]:::store
  IDX[("Índice de búsqueda<br/>resource_embeddings")]:::store
  OAI["OpenAI<br/>clasificación y embedding"]:::ext

  UC --> AG
  AG -->|"guarda"| DB
  UC -->|"ResourcePublished<br/>eventId · occurredAt<br/>resourceId · organizationId"| BUS
  BUS --> L1 --> DB
  BUS --> L2
  L2 --> OAI
  L2 --> IDX
```

*Figura 4. Eventos de dominio al publicar un recurso: registro de actividad en la misma petición e indexación asíncrona ([SVG](../assets/diagrams/eventos-dominio.svg)).*

| Evento | Contenido | Quién lo consume |
|---|---|---|
| `ResourcePublishedDomainEvent` | `eventId`, `occurredAt`, `resourceId`, `organizationId` | Indexación para la búsqueda (asíncrona) y registro de actividad (síncrono) |
| `ResourceUnpublishedDomainEvent` | Los mismos campos | Retirada del índice de búsqueda (asíncrona) y registro de actividad (síncrono) |

Los eventos se procesan en memoria, dentro del proceso de la API: no se persisten ni se entregan fuera de la aplicación. En el ciclo del catálogo emiten eventos la publicación y la retirada; existe además un evento interno que dispara el correo de invitación. Las entidades y las cuentas no emiten eventos de dominio.

El resto de la comunicación entre módulos es síncrona, mediante sus puertos de entrada, dentro de la misma transacción cuando corresponde.

## Proyecciones de lectura

La API separa la escritura de la lectura (un CQRS ligero, sobre una sola base de datos):

- **Escritura:** pasa por el modelo de dominio. El caso de uso carga el agregado, aplica sus reglas y lo guarda.
- **Lectura:** los listados y búsquedas consultan **proyecciones**. Son consultas SQL que devuelven solo los campos de cada vista, como la fila del catálogo publicado o la de los recursos de interés.
- **Filtros compartidos:** los filtros de recursos se definen una vez y una única pieza los traduce a SQL. La usan el catálogo de la entidad, el catálogo publicado y la búsqueda semántica. Los valores viajan siempre como parámetros y la ordenación admite solo una lista cerrada de campos.
- **Proyección materializada:** el índice de búsqueda (`resource_embeddings`) se mantiene mediante los eventos de publicación y retirada.

No hay réplicas ni sincronización entre almacenes: escritura y lectura comparten la misma base de datos.

## Arquitectura frontend

La aplicación web se organiza por áreas funcionales, cada una con las mismas capas, sobre unas piezas comunes de interfaz y de comunicación con la API.

<!-- diagrama: frontend-capas -->
```mermaid
---
title: "Nivel 3 · Componentes de la aplicación web: áreas y capas"
---
%% ConnectaDona — C4 nivel 3 (componentes de la aplicación web)
flowchart TB
  classDef cont fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef ext fill:#f4f6f8,stroke:#9aa3ad,color:#2e2230
  RT["<b>Router</b> · React Router 7<br/>rutas bajo demanda · guardas por rol · árbol de navegación"]
  FEAT["<b>features/</b> · una carpeta por área<br/>Acceso · Recursos · Entidades · Equipo · Gaia · Configuración · Tablero"]

  subgraph LAYERS["Capas dentro de cada área"]
    direction LR
    P["Páginas"] --> C["Componentes"] --> H["Hooks<br/>TanStack Query"] --> S["Servicios"] --> RP["Repositorios"]
  end

  subgraph COMMON["Piezas comunes"]
    direction LR
    SH["<b>Interfaz</b><br/>Page · ficha · tablas<br/>Radix UI · shadcn/ui · Tailwind<br/>iconos Heroicons · tema de marca"]
    ST["<b>Estado de interfaz</b><br/>Zustand"]
    CL["<b>Cliente HTTP</b><br/>Axios + token<br/>fetch en streaming (Gaia)"]
    SH ~~~ ST ~~~ CL
  end

  API[("API")]:::cont
  MAP["CartoCiudad · IGN · CARTO<br/>mapas con Leaflet"]:::ext

  RT --> FEAT --> LAYERS
  LAYERS --> COMMON
  COMMON -->|"REST + SSE (JSON)"| API
  COMMON -.->|"geocodificación y capas de mapa"| MAP
```

*Figura 5. Componentes de la aplicación web (C4, nivel 3): router, áreas, capas, piezas comunes y cliente HTTP ([SVG](../assets/diagrams/frontend-capas.svg)).*

- **Organización por áreas** (`features/`): acceso, recursos, entidades, equipo, Gaia, configuración y tablero. Cada área sigue las mismas capas: páginas → componentes → *hooks* → servicios → repositorio de acceso a la API.
- **Estado:** TanStack Query gestiona los datos de la API (caché, reintentos e invalidación) y Zustand, el estado propio de la interfaz.
- **Componentes compartidos** sobre Radix UI y shadcn/ui, con Tailwind CSS y un tema de marca definido en un solo lugar. Están documentados en Storybook.
- **Navegación:** rutas cargadas bajo demanda y guardas por rol, que solo organizan la navegación. Los permisos los decide la API, que devuelve qué acciones puede hacer cada persona.
- **Comunicación con la API:** un cliente HTTP común añade el token a cada petición. Gaia recibe sus respuestas en *streaming* con `fetch`.

## Integraciones y dependencias externas

La plataforma delega en servicios externos especializados las funciones que no son propias de su dominio.

| Servicio | Llamado desde | Uso |
|---|---|---|
| OpenAI | API | Modelo de lenguaje `gpt-4o-mini` y modelo de *embeddings* `text-embedding-3-small` |
| Cloudinary | API (subida y borrado); navegador (descarga) | Almacenamiento y entrega de los adjuntos de los recursos y de los logos |
| Resend | API | Correo transaccional en HTML y texto |
| CartoCiudad, IGN y CARTO | Navegador | Geocodificación de direcciones y capas de mapa |
| Google Fonts | Navegador | Tipografías de la interfaz |

## Stack tecnológico principal

Las tecnologías principales de cada capa, en las versiones de la versión de referencia:

| Capa | Tecnologías |
|---|---|
| Aplicación web | React 19.2, TypeScript 5.9 (modo `strict`), Vite 8, React Router 7, TanStack Query 5, Zustand 5, Tailwind CSS 4, Radix UI y shadcn/ui, Leaflet, MDXEditor, React-PDF |
| API | Java 21, Spring Boot 3.5.8 (Web, Data JPA, Security, Validation, Actuator), Spring Security como *OAuth2 Resource Server*, Hibernate Spatial, Flyway, springdoc-openapi 2.8.5 |
| IA y búsqueda | Spring AI 1.1.2, OpenAI, pgvector (índice HNSW), PostGIS |
| Datos | PostgreSQL 17 |
| Calidad | JUnit 5, Mockito, RestAssured, Testcontainers, Vitest, Testing Library, Playwright, Storybook, ESLint |
| Nube y entrega | AWS (Lightsail, S3, CloudFront, Route 53, ACM), Terraform, Docker, GitHub Actions, GitHub Container Registry |

## Decisiones arquitectónicas que facilitan la evolución y la integración

Algunas decisiones de diseño facilitan que la plataforma evolucione y se conecte con otros sistemas sin rehacer su núcleo. Son posibilidades que abre el diseño: ninguna de ellas está implementada hoy como interfaz de integración ([F05](F05-api-contratos.md#alcance-para-una-integración)).

| Decisión | Qué facilita |
|---|---|
| Dominio y casos de uso separados de los puntos de entrada (`modules/` y `apps/`) | Añadir una API de integración como un punto de entrada más, sin duplicar reglas de negocio |
| Políticas de acceso centralizadas, con denegación por defecto | Incorporar nuevos tipos de actor, como un sistema externo, en un único punto de decisión |
| Puertos y adaptadores para cada servicio externo | Sustituir proveedores (IA, ficheros, correo) o añadir adaptadores de salida hacia otros sistemas |
| Eventos de dominio en el ciclo de publicación | Punto de partida para que otros componentes reaccionen a los cambios del catálogo |
| Proyecciones de lectura y filtros definidos una sola vez | Exponer consultas del catálogo con el mismo comportamiento que la aplicación web |
| Identificadores UUID generados en el servidor y esquema gestionado con migraciones | Referencias estables entre sistemas y evolución controlada del modelo de datos |
| Especificación OpenAPI generada a partir del código | Documentación del contrato derivada de la implementación |
| Monolito modular en lugar de servicios distribuidos | Una sola pieza que desplegar y operar, organizada por dominios |

