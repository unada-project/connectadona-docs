# F06 · Inteligencia artificial y búsqueda

## En resumen

ConnectaDona aplica inteligencia artificial en tres capacidades:

1. el **motor de búsqueda inteligente** del catálogo;
2. la **incorporación asistida de recursos** a partir de textos, páginas web y documentos PDF;
3. **Gaia**, el asistente conversacional.

Toda la IA se ejecuta en la API: el navegador nunca llama al proveedor. Las tres capacidades comparten modelos, el índice vectorial y la recuperación de recursos. El motor de búsqueda y Gaia son líneas activas de desarrollo; esta ficha describe lo que hace la versión de referencia e identifica por separado lo que está en desarrollo.

| Aspecto | Versión de referencia |
|---|---|
| Proveedor | OpenAI, a través de Spring AI 1.1.2 |
| Modelo de lenguaje | `gpt-4o-mini`, con temperatura 0 |
| Modelo de *embeddings* | `text-embedding-3-small`, vectores de 1536 dimensiones |
| Almacenamiento vectorial | PostgreSQL con pgvector, índice HNSW con distancia coseno |
| Datos geográficos | PostGIS |
| Idioma | Instrucciones de Gaia en catalán; las de clasificación y creación asistida, en inglés, con resultados en catalán |

<!-- diagrama: componentes-ia -->
```mermaid
---
title: "Nivel 3 · Componentes de IA y búsqueda (dentro de la API)"
---
%% ConnectaDona — C4 nivel 3 (componentes de IA y búsqueda)
flowchart LR
  classDef cont fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef ext fill:#f4f6f8,stroke:#9aa3ad,color:#2e2230
  subgraph UI["Aplicación web"]
    direction TB
    U1["Buscador"]
    U2["Crear con IA"]
    U3["Publicar recurso"]
    U4["Gaia"]
  end

  subgraph BE["API · Spring AI"]
    direction TB
    C1["Búsqueda semántica<br/>+ filtros + rectángulo de mapa"]
    C2["Generador de propuestas<br/>extracción PDF (PDFBox) / web (jsoup)"]
    C3["Clasificador + vectorizador<br/>(asíncrono, tras publicar)"]
    C4["Asistente Gaia<br/>memoria + 2 herramientas"]
  end

  subgraph AI["OpenAI"]
    direction TB
    L["gpt-4o-mini<br/>lenguaje"]:::ext
    E["text-embedding-3-small<br/>vectores 1536"]:::ext
  end

  subgraph DB["Base de datos · PostgreSQL 17"]
    direction TB
    V[("Índice vectorial<br/>pgvector · HNSW coseno")]
    G[("Ubicaciones<br/>PostGIS")]
    M[("Memoria de<br/>conversación")]
  end

  U1 --> C1
  U2 --> C2
  U3 --> C3
  U4 --> C4
  C1 --> E
  C1 --> V
  C1 --> G
  C2 --> L
  C3 --> L
  C3 --> E
  C3 --> V
  C4 --> L
  C4 --> M
  C4 -->|"herramienta de búsqueda<br/>(sin filtros, 5 resultados)"| C1
```

*Figura 1. Componentes de IA y búsqueda dentro de la API (C4, nivel 3): qué capacidad usa qué componente, qué modelo y qué almacenamiento ([SVG](../assets/diagrams/componentes-ia.svg)).*

## Motor de búsqueda inteligente

El motor de búsqueda permite encontrar recursos describiendo una necesidad con palabras propias. Funciona en dos momentos: al publicar un recurso, que se indexa, y al buscar, que se compara con el índice.

Es uno de los componentes tecnológicos centrales de ConnectaDona y una capacidad transversal de la plataforma. En la versión de referencia la usan el buscador de recursos de la aplicación y la herramienta de búsqueda de Gaia.

| Capacidad actual | Implementación en la versión de referencia |
|---|---|
| Generación de *embeddings* | Un vector por recurso publicado, calculado a partir de su documento de búsqueda, y otro por cada consulta |
| Búsqueda vectorial | Similitud de coseno con pgvector sobre un índice HNSW |
| Recuperación semántica | La consulta en lenguaje natural se compara por significado con los recursos publicados y vigentes |
| Filtrado estructurado | Tipo, modalidad, ciudad y provincia, entidad y admisión en situación administrativa irregular |
| Búsqueda geográfica | Filtro por un rectángulo del mapa con PostGIS |
| Clasificación y taxonomías | Tipo y modalidad con valores cerrados, usados como filtros. La clasificación derivada por IA (intención, públicos, necesidades y temas) acompaña a cada resultado; no interviene en el filtrado ni en el orden |
| Almacenamiento | PostgreSQL con pgvector y PostGIS: el índice de búsqueda vive en la misma base de datos que el catálogo ([ficha F04](F04-arquitectura-datos.md#representaciones-vectoriales)) |

### Embeddings e indexación

Cada recurso publicado se representa con un vector (*embedding*) que resume su contenido. El vector se calcula al publicar, de forma asíncrona, a partir de un **documento de búsqueda** que combina:

1. título y descripción corta, con más peso;
2. una frase de intención según el tipo y la modalidad;
3. tipo y modalidad;
4. descripción detallada;
5. requisitos de acceso y documentación necesaria.

En la misma indexación, el modelo de lenguaje clasifica el recurso (intención, públicos, necesidades y términos temáticos) y se calcula su texto léxico. La ubicación, la entidad, las fechas y los datos de contacto no forman parte del documento de búsqueda: se aplican como filtros o no intervienen.

<!-- diagrama: vectorizacion -->
```mermaid
%% ConnectaDona — Indexación de un recurso al publicarlo
sequenceDiagram
  actor T as Profesional
  participant A as API
  participant E as Evento de dominio
  participant L as OpenAI gpt-4o-mini
  participant V as OpenAI embeddings
  participant DB as PostgreSQL · pgvector
  T->>A: Publicar recurso
  A->>DB: estado = PUBLISHED, published_at
  A-->>T: Publicado
  A-)E: Recurso publicado (asíncrono)
  E->>E: Documento de búsqueda: título, resumen,<br/>intención, tipo, modalidad, descripción, requisitos
  E->>L: Clasificación (intención, públicos, necesidades, temas)
  E->>V: Vector de 1536 dimensiones
  E->>DB: Alta o actualización en el índice (HNSW)
  Note over T,DB: Al retirar el recurso, otro evento lo elimina del índice
```

*Figura 2. Indexación de un recurso al publicarlo ([SVG](../assets/diagrams/vectorizacion.svg)).*

Al retirar un recurso, su entrada sale del índice. Cada vector guarda el modelo con el que se generó y la versión del documento de búsqueda. La indexación se produce al publicar y no se reintenta si falla: el recurso queda publicado, pero fuera de la búsqueda, hasta que se vuelve a publicar.

### Recuperación semántica, filtros y consultas geográficas

La búsqueda compara la consulta de la profesional, en lenguaje natural, con los vectores de los recursos publicados y vigentes:

1. calcula el *embedding* de la consulta (una llamada al proveedor);
2. calcula la similitud de coseno con el índice;
3. aplica los filtros estructurados y geográficos;
4. ordena por puntuación descendente y pagina.

<!-- diagrama: busqueda-semantica -->
```mermaid
%% Búsqueda semántica (perfil por defecto)
sequenceDiagram
  autonumber
  actor U as Profesional
  participant W as Aplicación web
  participant A as API
  participant E as OpenAI (embeddings)
  participant DB as PostgreSQL<br/>(pgvector + PostGIS)

  U->>W: Consulta en lenguaje natural + filtros
  W->>A: GET /backoffice/resources/search/semantic?q=…
  A->>A: Valida los filtros
  A->>E: Vector de la consulta (text-embedding-3-small)
  E-->>A: Vector de 1536 dimensiones
  A->>DB: Similitud de coseno con el índice de recursos<br/>+ solo publicados y vigentes<br/>+ tipo, modalidad, ciudad, entidad, situación administrativa<br/>+ rectángulo geográfico (PostGIS)
  DB-->>A: Recursos ordenados por puntuación
  A->>DB: Total de recursos que cumplen los filtros
  A-->>W: Página de resultados (score, clasificación, entidad, ciudad)
  W-->>U: Lista y mapa
```

*Figura 3. Secuencia de una búsqueda semántica ([SVG](../assets/diagrams/busqueda-semantica.svg)).*

| Elemento | Comportamiento en la versión de referencia |
|---|---|
| Filtros fijos | Solo recursos publicados y con la inscripción abierta |
| Filtros estructurados | Tipo, modalidad, ciudad y provincia normalizadas, entidad y admisión en situación administrativa irregular |
| Filtro geográfico | Rectángulo (oeste, sur, este, norte) aplicado con `ST_Covers(ST_MakeEnvelope(…), geom)` sobre puntos en WGS 84 con índice GiST: el área visible del mapa o el área que dibuja la profesional. No hay búsqueda por radio ni ordenación por distancia |
| Ranking | Similitud de coseno entre la consulta y el documento de búsqueda; cada resultado incluye su puntuación (`score`) y la clasificación derivada |
| Umbral de relevancia | No se aplica: la búsqueda devuelve los recursos más cercanos que cumplen los filtros |

El catálogo publicado también se puede consultar con filtros SQL, sin IA ([ficha F05](F05-api-contratos.md)); esa consulta no depende del proveedor.

### Línea de desarrollo

El motor de búsqueda inteligente es una de las principales líneas de evolución tecnológica de ConnectaDona y un ámbito activo de investigación, desarrollo y mejora continua. Su desarrollo se centra en mejorar el descubrimiento de recursos sociales mediante estrategias de búsqueda vectorial e híbrida, que combinen relevancia semántica, coincidencia textual, criterios estructurados, taxonomías e información geográfica. Esta evolución incluye experimentar con distintas estrategias de recuperación, ranking y reranking, con una evaluación sistemática que permita medir y mejorar la calidad de los resultados.

**Qué existe hoy de forma experimental.** El código incluye perfiles de ejecución **experimentales**, pensados para evaluación, que añaden capas a la recuperación semántica:

- reformulación de la consulta y análisis de su intención con el modelo de lenguaje;
- recuperación textual con el texto completo de PostgreSQL;
- puntuación híbrida;
- dos etapas de reordenación.

La aplicación no los usa: utiliza la recuperación semántica descrita arriba. El repositorio incluye también baterías de consultas en catalán y castellano y el cálculo de métricas de relevancia (precision@k, MRR, top-1), que se ejecutan manualmente.

| Ámbito | Líneas de trabajo |
|---|---|
| **Búsqueda vectorial y semántica** | Mejorar las representaciones vectoriales de los recursos; optimizar la recuperación semántica; evaluar distintas estrategias de *embeddings*; comprender mejor las consultas en lenguaje natural |
| **Búsqueda híbrida** | Combinar la recuperación semántica y la textual; integrar criterios estructurados; aprovechar taxonomías y clasificaciones; incorporar criterios geográficos a la relevancia; combinar distintas señales de relevancia |
| **Ranking y relevancia** | Optimizar el orden de los resultados; evaluar estrategias de ranking y reranking; adaptar los resultados a las características de cada consulta; mejorar la precisión en el descubrimiento de recursos |
| **Evaluación y mejora continua** | Evaluar sistemáticamente la calidad de la recuperación; construir conjuntos de consultas y resultados de referencia; comparar estrategias de búsqueda; medir relevancia, precisión y rendimiento; identificar oportunidades de mejora |

**Reutilización.** El motor se concibe como una capacidad transversal que proporciona servicios de recuperación de información:

- al buscador de recursos sociales;
- a las capacidades de recuperación de Gaia ([evolución de Gaia](#evolución-de-gaia));
- a otros casos de uso de asistencia inteligente;
- a futuras integraciones con otros sistemas.

Hoy lo usan el buscador y Gaia. Los nuevos casos de asistencia y las integraciones externas son posibilidades que no están implementadas ([ficha F10](F10-interoperabilidad.md#escenario-2--búsqueda-inteligente-integrada)).

Estas líneas marcan una dirección de trabajo, no algoritmos ni estrategias decididas. Ninguna forma parte del comportamiento de la versión de referencia mientras no se incorpore a la aplicación.

<!-- diagrama: busqueda-evolucion -->
```mermaid
---
title: "Motor de búsqueda: recuperación en uso y línea de desarrollo"
---
flowchart LR
  classDef now fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef dev fill:#ffffff,stroke:#0f766e,stroke-width:2px,stroke-dasharray:6 4,color:#12302d

  Q(["Consulta en lenguaje natural<br/>+ filtros + área del mapa"])
  SEM["<b>Recuperación semántica</b><br/>embedding de la consulta<br/>similitud de coseno (pgvector)"]:::now
  FIL["<b>Filtros estructurados y geográficos</b><br/>publicado y vigente · tipo · modalidad<br/>ciudad · entidad · situación administrativa<br/>rectángulo del mapa (PostGIS)"]:::now
  R(["<b>Resultados</b><br/>ordenados por similitud"]):::now
  DEV["<b>En desarrollo</b><br/>búsqueda híbrida con criterios textuales<br/>optimización del ranking<br/>evaluación sistemática de la relevancia"]:::dev

  Q --> SEM --> FIL --> R
  DEV -.-> SEM

  subgraph LEY["Leyenda"]
    direction LR
    K1["en uso"]:::now
    K2["en desarrollo o experimental"]:::dev
  end
```

*Figura 4. Recuperación en uso (línea continua) y línea de desarrollo (línea discontinua) ([SVG](../assets/diagrams/busqueda-evolucion.svg)).*

## Incorporación asistida de recursos

La incorporación asistida transforma información **no estructurada** (el texto de un folleto, una página web o un PDF) en una **propuesta de recurso social estructurada**, con los mismos campos que la ficha. La propuesta no se guarda: la profesional la revisa, la corrige y la completa antes de crear el recurso como borrador. La participación humana es parte del proceso, no un paso opcional.

<!-- diagrama: creacion-asistida -->
```mermaid
%% Creación asistida de recursos: PDF / URL / texto → propuesta → revisión → alta → publicación
sequenceDiagram
  autonumber
  actor T as Profesional
  participant W as Aplicación web
  participant A as API
  participant X as Extracción<br/>(PDFBox / jsoup)
  participant L as OpenAI (gpt-4o-mini)
  participant E as OpenAI (embeddings)
  participant DB as PostgreSQL

  alt Texto
    W->>A: POST /backoffice/resources/preview (TEXT)
  else URL
    W->>A: POST /backoffice/resources/preview (URL)
    A->>X: Descarga la página y extrae el texto
    X-->>A: Texto limpio
  else PDF
    W->>A: POST /backoffice/resources/preview/pdf
    A->>X: Extrae el texto del PDF
    X-->>A: Texto
  end
  A->>L: Instrucciones + texto, con salida en esquema JSON
  L-->>A: Ficha propuesta
  A-->>W: Propuesta en borrador (no se guarda)
  T->>W: Revisa y completa la ficha
  W->>A: POST /backoffice/resources
  A->>DB: Guarda el recurso en borrador (validaciones del dominio)
  T->>W: Publica
  W->>A: POST /backoffice/resources/{id}/publish
  A->>DB: Estado publicado
  rect rgba(220,220,255,0.3)
  Note over A,DB: Indexación asíncrona tras la publicación
    A->>L: Clasificación (intención, audiencias, necesidades, temas)
    A->>E: Vector del documento de búsqueda
    A->>DB: Guarda vector y clasificación en el índice
  end
```

*Figura 5. Incorporación asistida: propuesta, revisión humana, alta y publicación ([SVG](../assets/diagrams/creacion-asistida.svg)).*

| Paso | Qué ocurre |
|---|---|
| **Extracción** | Texto: se usa tal cual. Página web: la API la descarga y elimina la navegación, los pies y los formularios (jsoup). PDF: la API extrae su texto (Apache PDFBox) |
| **Estructuración** | El modelo de lenguaje recibe instrucciones y el texto, y devuelve una ficha según un **esquema JSON**: título, descripción corta, descripción detallada en Markdown con un resumen inicial y secciones fijas, URL, modalidad, tipo, requisitos y documentación |
| **Validación humana** | La profesional revisa y corrige la propuesta, con el indicador de calidad, y añade ubicación, fechas y contacto |
| **Alta** | El recurso se crea en borrador y pasa todas las validaciones del dominio; al publicarlo, se indexa |

| Fuente | Límites |
|---|---|
| Texto | De 20 a 20.000 caracteres (la interfaz pide un mínimo de 500) |
| Página web | Solo `http` y `https`; 10 s y 5 MB como máximo; se exigen al menos 100 caracteres de contenido y se usan hasta 20.000 |
| PDF | Hasta 10 MB y 50 páginas; se exigen al menos 100 caracteres de texto y se usan hasta 20.000. El PDF debe contener texto: no se aplica reconocimiento óptico de caracteres |

Las instrucciones piden al modelo que no invente teléfonos, direcciones, URL, fechas, precios ni nombres. Si el proveedor no responde, el recurso se puede crear con el formulario manual.

## Gaia

Gaia es el **asistente conversacional** de ConnectaDona, disponible en beta. Ayuda a la profesional a ordenar la situación que describe y localiza recursos del catálogo publicado mediante herramientas de consulta. Es un caso de **generación aumentada con recuperación** (RAG): el modelo responde a partir de los recursos que encuentran sus herramientas.

<!-- diagrama: gaia -->
```mermaid
%% Asistente Gaia: un turno de conversación
sequenceDiagram
  autonumber
  actor T as Profesional
  participant W as Aplicación web
  participant A as API (Gaia)
  participant M as Memoria de conversación<br/>(PostgreSQL)
  participant L as OpenAI (gpt-4o-mini)
  participant H as Herramientas<br/>de catálogo

  T->>W: Mensaje
  W->>A: POST /backoffice/assistant/chat/reply/stream {sessionId?, message}
  A-->>W: event: session {sessionId}
  A->>M: Últimos 20 mensajes de la conversación
  A->>L: Instrucciones + historial + mensaje + herramientas disponibles
  loop Cuando el modelo lo decide
    L-->>A: Llamada a herramienta
    alt Buscar recursos
      A->>H: Búsqueda semántica en el catálogo publicado (5 resultados)
    else Consultar ficha
      A->>H: Detalle de un recurso
    end
    H-->>A: Resultados
    A->>L: Resultados de la herramienta
  end
  L-->>A: Respuesta en fragmentos
  A-->>W: event: delta {text} (n veces)
  A->>M: Guarda el mensaje y la respuesta
  A-->>W: event: done {sessionId}
  W-->>T: Respuesta en Markdown con enlaces a las fichas
```

*Figura 6. Un turno de conversación con Gaia: memoria, herramientas y respuesta en streaming ([SVG](../assets/diagrams/gaia.svg)).*

| Elemento | Versión de referencia |
|---|---|
| Modelo de lenguaje | `gpt-4o-mini`, mediante Spring AI |
| Instrucciones | En catalán. Piden conversar primero, hacer como máximo una pregunta por turno, no inventar recursos y recomendar solo recursos encontrados en el catálogo, con enlace a su ficha |
| Herramienta «buscar recursos» | Búsqueda semántica en el catálogo publicado y vigente; devuelve los 5 resultados más cercanos, sin filtros |
| Herramienta «consultar ficha» | Detalle de un recurso publicado por su identificador, sin datos de contacto |
| Acceso al catálogo | Solo lectura y solo recursos publicados. El modelo decide en cada turno si usa las herramientas y cuántas veces |
| Contexto conversacional | Los últimos 20 mensajes de la conversación, guardados en PostgreSQL. Cada conversación pertenece a una profesional y caduca 30 días después del último mensaje |
| *Streaming* | Respuesta en Markdown, por fragmentos, mediante Server-Sent Events (`session`, `delta`, `done`, `error`) |
| Presentación | La aplicación web convierte los recursos enlazados en tarjetas, con el motivo por el que encajan, y ofrece las preguntas de Gaia como respuestas rápidas |

Gaia no gestiona casos ni guarda expedientes; la decisión final es siempre de la profesional.

### Evolución de Gaia

En la versión de referencia, Gaia resuelve un único caso de uso: orientar a una profesional desde la descripción de un caso hasta los recursos del catálogo. Su evolución no se limita a mejorar ese chat ni a ofrecer otra forma de usar el buscador. La orienta hacia una **capa de asistencia inteligente transversal** a ConnectaDona, capaz de adaptar su comportamiento a distintas necesidades, contextos, perfiles de usuario y casos de uso.

Las líneas siguientes están en evolución activa. La segunda columna describe solo lo que hace hoy la versión de referencia; nada de la primera columna forma parte todavía de su comportamiento.

| Línea de evolución | Punto de partida en la versión de referencia |
|---|---|
| Comprensión contextual de necesidades y objetivos | Las instrucciones piden conversar primero y hacer como máximo una pregunta por turno, para ordenar el caso antes de proponer recursos |
| Capacidades conversacionales | Respuestas en Markdown y en *streaming*, en catalán, con preguntas ofrecidas como respuestas rápidas |
| Gestión del contexto, el estado y la memoria | Ventana con los últimos 20 mensajes de cada conversación, que pertenece a una profesional y caduca a los 30 días |
| Arquitectura para múltiples casos de uso | Un único caso de uso, con unas instrucciones y un conjunto de herramientas fijos |
| Orquestación de herramientas y capacidades especializadas | Dos herramientas de solo lectura sobre el catálogo; el modelo decide en cada turno si las usa |
| Recuperación contextual de información | Recuperación sobre los recursos publicados y vigentes, a partir de la consulta que formula el modelo |
| Búsqueda vectorial e híbrida | La herramienta de búsqueda usa la recuperación semántica, sin filtros. La búsqueda híbrida es experimental en el [motor de búsqueda](#línea-de-desarrollo) |
| Relevancia de las recomendaciones | Solo se recomiendan recursos encontrados en el catálogo, con enlace a su ficha y el motivo por el que encajan |
| Evaluación sistemática de respuestas y comportamiento | Las pruebas automáticas verifican el flujo con un modelo simulado; la calidad de las respuestas del modelo real no forma parte de esas pruebas |

Estas líneas marcan una dirección de trabajo, no una arquitectura futura decidida ni un compromiso de funcionalidades concretas. Mientras dure la beta, el comportamiento y el formato de las respuestas pueden cambiar.

## Dependencias y datos enviados al proveedor

Las funciones de IA dependen de un proveedor externo, al que se envía en cada caso solo lo necesario.

| Flujo | Llamadas al proveedor | Datos enviados |
|---|---|---|
| Búsqueda | 1 de *embedding* por búsqueda | Texto de la consulta |
| Indexación | 1 de lenguaje y 1 de *embedding* por publicación | Título, descripciones, requisitos y documentación del recurso; no se envían los campos de contacto |
| Creación asistida | 1 de lenguaje por propuesta | Texto, contenido de la página o texto del PDF aportados |
| Gaia | Una o varias por turno | Mensajes de la conversación dentro de la ventana de memoria y resultados de las herramientas |

El catálogo con filtros, el mapa, las fichas y la gestión de recursos, entidades y equipo no dependen del proveedor. El tratamiento de datos personales en estos flujos se describe en la [ficha F07](F07-seguridad-privacidad.md#interacción-con-proveedores-externos-de-inteligencia-artificial).

