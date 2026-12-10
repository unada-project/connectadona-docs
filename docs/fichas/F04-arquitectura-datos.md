# F04 · Arquitectura y modelo de datos

## En resumen

ConnectaDona guarda todos sus datos en **una única base de datos PostgreSQL 17**, centrada en el catálogo de recursos sociales. El modelo tiene once tablas, una vista de recursos publicados y vigentes y un esquema aparte para la auditoría. Dos extensiones amplían PostgreSQL: **pgvector**, para la búsqueda por significado, y **PostGIS**, para la ubicación geográfica.

Todo el esquema se define en **migraciones Flyway** (V1–V10). La propia base de datos protege la integridad de las relaciones y las reglas principales del dominio. Las únicas personas modeladas son las profesionales que usan la aplicación y los contactos que figuran en entidades y recursos: no hay tablas de personas atendidas, casos ni expedientes.

El diccionario de datos y el esquema físico completos están en los anexos: [diccionario de datos](../anexos/diccionario-datos.md) y esquema físico (pendiente de autorización, ver [Anexos](../anexos/index.md)).

## PostgreSQL y extensiones

Toda la información se guarda en una sola base de datos PostgreSQL, ampliada con extensiones para la búsqueda por significado y la información geográfica.

| Aspecto | Descripción |
|---|---|
| Motor | PostgreSQL 17. Servicio gestionado (AWS Lightsail) en producción; la misma versión en desarrollo y en la integración continua |
| pgvector | Columna `vector(1536)` con los *embeddings* de los recursos publicados e índice HNSW con distancia coseno |
| PostGIS | Geometría `Point` en WGS 84 (SRID 4326) de la ubicación de cada recurso, con índice espacial GiST |
| Texto completo | Columna `tsvector` con índice GIN en el índice de búsqueda |
| Gestión del esquema | Solo con migraciones Flyway, que se aplican al arrancar la API. Hibernate trabaja en modo `validate`: comprueba el esquema, pero no lo modifica |
| Acceso | Escrituras mediante JPA a través del modelo de dominio; lecturas mediante consultas SQL a proyecciones ([ficha F03](F03-arquitectura-software.md#proyecciones-de-lectura)) |
| Ficheros | Los binarios de adjuntos y logos están en un servicio externo (Cloudinary). La base de datos guarda sus metadatos y su URL |

## Entidades principales y relaciones

El modelo gira en torno a tres conceptos: las **entidades** sociales, las **profesionales** que trabajan en ellas y los **recursos** que publican. El resto de tablas completan esos conceptos (ubicación, adjuntos, índice de búsqueda) o registran el uso que hacen de ellos las profesionales (recursos de interés, conversaciones con Gaia).

<!-- diagrama: er-conceptual -->
```mermaid
---
title: "Modelo conceptual: entidades principales y cardinalidades"
---
erDiagram
  ENTIDAD ||--o{ PERTENENCIA : "tiene en su equipo"
  CUENTA ||--o| PERTENENCIA : "pertenece mediante"
  ENTIDAD ||--o{ RECURSO : "es propietaria de"
  RECURSO ||--o| UBICACION : "se ofrece en"
  RECURSO ||--o{ ADJUNTO : "documenta con"
  RECURSO ||--o| ENTRADA_INDICE : "se indexa en (si está publicado)"
  CUENTA ||--o{ RECURSO_DE_INTERES : "marca"
  RECURSO ||--o{ RECURSO_DE_INTERES : "es marcado en"
  CUENTA ||--o{ CONVERSACION_GAIA : "inicia"
  CONVERSACION_GAIA ||--o{ MENSAJE : "contiene"
  CUENTA ||--o{ ENLACE_UN_SOLO_USO : "recibe"
```

*Figura 1. Modelo conceptual: entidades principales y cardinalidades ([SVG](../assets/diagrams/er-conceptual.svg)).*

| Concepto | Tabla | Cardinalidad clave |
|---|---|---|
| Entidad social | `organizations` | Una entidad tiene 0..n recursos y 0..n profesionales |
| Cuenta de acceso | `accounts` | Una cuenta tiene como máximo una pertenencia |
| Pertenencia (profesional) | `organization_memberships` | Une una cuenta con una entidad y un rol; una entidad por profesional |
| Recurso social | `social_resources` | Pertenece a una sola entidad |
| Ubicación | `resource_locations` | 0..1 por recurso |
| Adjunto | `resource_files` | 0..5 por recurso |
| Recurso de interés | `account_favorite_resources` | Relación n:m entre cuentas y recursos |
| Entrada del índice de búsqueda | `resource_embeddings` | 0..1 por recurso; existe mientras está publicado |
| Conversación de Gaia y mensajes | `assistant_conversations`, `spring_ai_chat_memory` | Una cuenta tiene 0..n conversaciones; cada una conserva sus últimos mensajes |
| Enlace de un solo uso | `account_links` | 0..n por cuenta (invitación o restablecimiento de contraseña) |

### Organizaciones y usuarios

Una **profesional** es la combinación de una **cuenta** (email, credencial, estado y rol de plataforma) y su **pertenencia** a una entidad (nombre visible y rol en la entidad). Separar ambos conceptos permite que el rol de plataforma viaje en el token de sesión, mientras que la entidad y el rol en ella se consultan en cada petición.

<!-- diagrama: er-identidad -->
```mermaid
%% ConnectaDona — Identidad, entidades y recursos de interés
%% Todas las relaciones tienen clave foránea. Los valores permitidos se validan en la aplicación y con CHECK en la base de datos.
%% [DP] = dato personal. NN = NOT NULL.
erDiagram
  accounts {
    uuid id PK "NN, UUID v4 generado en servidor"
    varchar255 email UK "NN [DP] login, único sin mayúsculas"
    varchar255 password_hash "NN credencial, nunca se intercambia"
    varchar255 status "NN INVITED|ACTIVE"
    varchar255 global_role "NN USER|PLATFORM_ADMIN"
    bigint version "NN, +1 en cada cambio"
  }
  organizations {
    uuid id PK "NN"
    varchar255 name "NN 1-100"
    text name_normalized UK "generada, única"
    varchar255 status "NN ACTIVE|INACTIVE"
    varchar100 email "contacto de la entidad"
    text description
    varchar2048 url
    varchar20 phone "contacto de la entidad"
    varchar2048 image_url
    bigint version "NN"
  }
  organization_memberships {
    uuid id PK "NN"
    uuid organization_id FK "NN"
    uuid account_id FK "NN, único: una entidad"
    varchar255 name "NN [DP] 2-100"
    varchar255 role "NN ORG_TECHNICIAN|ORG_COORDINATOR"
  }
  account_favorite_resources {
    uuid account_id PK,FK "NN"
    uuid resource_id PK,FK "NN"
    timestamptz created_at "NN"
  }
  social_resources {
    uuid id PK
    uuid organization_id FK
  }

  organizations ||--o{ organization_memberships : "equipo (se rechaza)"
  accounts ||--o| organization_memberships : "pertenencia (cascada)"
  accounts ||--o{ account_favorite_resources : "marca (cascada)"
  social_resources ||--o{ account_favorite_resources : "marcado (cascada)"
  organizations ||--o{ social_resources : "publica (se rechaza)"
```

*Figura 2. Cuentas, entidades, pertenencias y recursos de interés, con sus campos ([SVG](../assets/diagrams/er-identidad.svg)).*

### Recursos sociales

El **recurso social** (`social_resources`) es la entidad central del modelo. Cada recurso pertenece a una sola entidad y reúne en una fila la ficha completa: identificación, descripción, clasificación (tipo y modalidad), condiciones de acceso, fechas de inscripción, contacto y estado de publicación. 

A su alrededor se organizan tres tablas dependientes, que se borran con él: la **ubicación** (como máximo una por recurso, con coordenadas y punto PostGIS), los **adjuntos** (hasta cinco, con sus metadatos; el fichero está en el servicio de almacenamiento) y la **entrada del índice de búsqueda**, que solo existe mientras el recurso está publicado. 

Las profesionales de cualquier entidad pueden además marcarlo como recurso de interés.

<!-- diagrama: er-recursos -->
```mermaid
%% ConnectaDona — Recursos sociales, ubicación y adjuntos (campos principales)
%% Entre paréntesis, la política de borrado de cada relación. [DP] = dato personal.
erDiagram
  direction LR
  organizations {
    uuid id PK
    varchar name UK "único sin acentos ni mayúsculas"
  }
  social_resources {
    uuid id PK "UUID v4 generado en el servidor"
    uuid organization_id FK "entidad propietaria"
    varchar title "1-100"
    varchar short_description "1-255"
    text description "Markdown"
    varchar type "TRAINING|ORIENTATION"
    varchar modality "ONLINE|OFFLINE|HYBRID"
    varchar status "DRAFT|PUBLISHED"
    jsonb requirements "lista de textos"
    jsonb documentation "lista de textos"
    boolean irregular_administrative_admission
    date registration_start_date
    date last_registration_date "determina la vigencia"
    varchar contact_name "[DP]"
    varchar contact_email "[DP]"
    varchar contact_phone "[DP]"
    timestamptz published_at
    timestamptz updated_at
    bigint version "+1 en cada cambio"
  }
  resource_locations {
    uuid id PK
    uuid resource_id FK "único"
    text formatted_address
    varchar city
    varchar province
    float8 latitude "WGS 84"
    float8 longitude "WGS 84"
    geometry geom "Point 4326, generada"
  }
  resource_files {
    uuid id PK
    uuid resource_id FK
    varchar storage_key UK "clave en el almacenamiento"
    varchar content_type "PDF, JPEG, PNG, DOC, DOCX"
    bigint size_bytes "hasta 10 MB; 5 por recurso"
  }
  resource_embeddings {
    uuid resource_id PK,FK
    text embedded_text "documento de búsqueda"
    vector embedding "1536 dimensiones"
    tsvector lexical_tsv "texto completo"
    varchar intent_type "clasificación por IA"
    jsonb audiences "clasificación por IA"
    jsonb needs "clasificación por IA"
    varchar model_name
    smallint document_version
  }

  organizations ||--o{ social_resources : "publica (se rechaza)"
  social_resources ||--o| resource_locations : "ubicación (cascada)"
  social_resources ||--o{ resource_files : "adjuntos (cascada)"
  social_resources ||--o| resource_embeddings : "índice (cascada)"
```

*Figura 3. Recurso social y sus tablas asociadas: ubicación, adjuntos e índice de búsqueda (campos principales) ([SVG](../assets/diagrams/er-recursos.svg)).*

Los requisitos y la documentación necesaria se guardan como listas JSON (`jsonb`) dentro del recurso. La descripción detallada es texto Markdown. El contacto del recurso (nombre, email y teléfono) forma parte de la ficha.

## Un recurso de ejemplo

El siguiente recurso es **ficticio** y usa solo campos, relaciones y valores del modelo de datos de la versión de referencia. Representa un programa de formación digital publicado por una entidad de la red.

<!-- diagrama: recurso-ejemplo -->
```mermaid
---
title: "Ejemplo ficticio: un recurso y los registros relacionados"
---
flowchart LR
  classDef neg fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef ia fill:#e8f4f2,stroke:#0f766e,color:#12302d
  classDef idn fill:#fff8e6,stroke:#c9a227,color:#2e2230

  ORG["<b>organizations</b><br/>Associació Exemple<br/>id 11111111-…"]:::neg
  RES["<b>social_resources</b><br/>Programa de competències digitals<br/>TRAINING · HYBRID · PUBLISHED<br/>id 3d9f6b1e-…"]:::neg
  LOC["<b>resource_locations</b><br/>Badalona, Barcelona<br/>41.4500, 2.2470 → geom"]:::neg
  FIL["<b>resource_files</b><br/>programa.pdf<br/>application/pdf"]:::neg
  EMB["<b>resource_embeddings</b><br/>vector 1536 · texto léxico<br/>needs: EMPLOYMENT, DIGITAL_SKILLS"]:::ia
  FAV["<b>account_favorite_resources</b><br/>marcas de interés<br/>de cualquier profesional de la red"]:::idn

  ORG -->|"organization_id"| RES
  RES -->|"resource_id · 0..1"| LOC
  RES -->|"resource_id · 0..5"| FIL
  RES -->|"resource_id · 0..1<br/>solo si está publicado"| EMB
  RES -->|"resource_id · 0..n"| FAV
```

*Figura 4. El recurso de ejemplo y los registros relacionados en otras tablas ([SVG](../assets/diagrams/recurso-ejemplo.svg)). El ejemplo usa también campos que la figura 3 omite; todos figuran en el [diccionario de datos](../anexos/diccionario-datos.md).*

**Recurso** (`social_resources`), en representación conceptual:

```json
{
  "id": "3d9f6b1e-8c2a-4e57-a1d0-5b7c9e2f4a61",
  "organization_id": "11111111-1111-1111-1111-111111111111",
  "title": "Programa de competències digitals per a dones",
  "short_description": "Formació pràctica en eines digitals per a la recerca de feina.",
  "description": "### Què és\n…\n### Què ofereix\n…\n### A qui s'adreça\nDones en situació d'atur…\n### Com accedir-hi\n…",
  "type": "TRAINING",
  "modality": "HYBRID",
  "status": "PUBLISHED",
  "requirements": ["Dones majors de 18 anys", "Estar en situació d'atur"],
  "documentation": ["Document d'identitat", "Targeta de demandant d'ocupació"],
  "irregular_administrative_admission": true,
  "registration_start_date": "2027-01-10",
  "last_registration_date": "2027-02-15",
  "web_url": "https://entitat.example.org/programa-digital",
  "contact_name": "Servei d'orientació laboral",
  "contact_email": "orientacio@example.org",
  "contact_phone": "+34 600 000 000",
  "published_at": "2027-01-08T09:30:00Z",
  "created_at": "2027-01-05T11:12:00Z",
  "updated_at": "2027-01-08T09:30:00Z",
  "version": 3
}
```

**Registros relacionados:**

| Tabla | Contenido de ejemplo |
|---|---|
| `organizations` | `Associació Exemple`, con su `id`, descripción, contacto institucional, web y logo |
| `resource_locations` | `raw_address` «Carrer Exemple 10, Badalona»; `city` Badalona y `province` Barcelona, con sus formas normalizadas `badalona` y `barcelona`; `autonomous_community` Catalunya; `country` España; `latitude` 41.4500 y `longitude` 2.2470; `geom` generado por la base de datos |
| `resource_files` | `programa.pdf`, `application/pdf`, con su clave de almacenamiento y su URL de entrega |
| `resource_embeddings` | Documento de búsqueda, vector de 1536 dimensiones, texto léxico y clasificación derivada: `intent_type` TRAINING, `audiences` [ADULTS], `needs` [EMPLOYMENT, DIGITAL_SKILLS], `topic_terms` [«competències digitals», «recerca de feina»] |
| `account_favorite_resources` | Una fila por cada profesional, de cualquier entidad, que lo guarda como recurso de interés |

**Cómo se representa cada aspecto:**

| Aspecto | Representación en el modelo |
|---|---|
| Identificación | `id` (UUID v4 generado en el servidor), estable durante toda la vida del recurso |
| Organización responsable | `organization_id`, clave foránea a `organizations`. Un recurso pertenece a una sola entidad |
| Descripción | `title`, `short_description` y `description` (Markdown, con secciones habituales) |
| Categorías | `type` y `modality`, con valores cerrados. La clasificación derivada (`intent_type`, `needs`, `topic_terms`) completa la categorización para la búsqueda |
| Destinatarios | No hay un campo estructurado de destinatarios en la ficha. Se describen en la sección *A qui s'adreça* de la descripción y se concretan en `requirements` e `irregular_administrative_admission`. Los públicos (`audiences`) solo existen en la clasificación derivada por IA |
| Requisitos de acceso | `requirements` y `documentation`, listas JSON de textos; fechas de inscripción en `registration_start_date` y `last_registration_date` |
| Información geográfica | Fila en `resource_locations` con dirección, componentes normalizados, coordenadas WGS 84 y punto PostGIS |
| Estado de publicación | `status` (`DRAFT` o `PUBLISHED`) y `published_at`. La vigencia no se guarda: se deriva de `last_registration_date` en la vista `published_resources` |
| Relaciones con otras entidades | Entidad propietaria, ubicación, adjuntos, entrada del índice de búsqueda y marcas de interés, con las cardinalidades de la figura |
| Trazabilidad | `created_at`, `updated_at`, `version` y, en el esquema `audit`, el historial de cada cambio y las acciones de publicación |

## Taxonomías y clasificaciones

Las taxonomías son listas cerradas de valores, guardadas como texto en mayúsculas y protegidas con restricciones `CHECK`.

| Taxonomía            | Valores                             |
| -------------------- | ----------------------------------- |
| Tipo de recurso      | `TRAINING`, `ORIENTATION`           |
| Modalidad            | `ONLINE`, `OFFLINE`, `HYBRID`       |
| Estado del recurso   | `DRAFT`, `PUBLISHED`                |
| Estado de la cuenta  | `INVITED`, `ACTIVE`                 |
| Rol de plataforma    | `USER`, `PLATFORM_ADMIN`            |
| Rol en la entidad    | `ORG_TECHNICIAN`, `ORG_COORDINATOR` |
| Estado de la entidad | `ACTIVE`, `INACTIVE`                |

La **clasificación derivada por IA** (intención, públicos, necesidades y términos temáticos) se guarda solo en el índice de búsqueda y se regenera en cada publicación. Es orientativa y, actualmente, no forma parte de la ficha del recurso.

## Identificadores

Cada registro tiene un identificador propio que no cambia y que no depende de ningún dato de negocio, lo que permite referenciarlo de forma estable desde la aplicación, desde la API y, en su caso, desde otros sistemas.

- Todas las claves primarias son **UUID v4 generados en el servidor**, estables durante toda la vida del registro.
- **Claves naturales únicas:** el email de la cuenta (sin distinguir mayúsculas) y el nombre de la entidad (sin distinguir acentos ni mayúsculas, mediante una columna normalizada generada).
- Las tablas principales tienen `created_at`, `updated_at` y `version`. La base de datos las mantiene con *triggers*, y `version` aumenta en uno con cada cambio.
- No hay identificadores externos ni tablas de correspondencia con otros sistemas.

## Ciclo de vida de los recursos

Los estados y las acciones se describen en la [ficha F02](F02-capacidades-funcionales.md#ciclo-de-vida-y-publicación). En los datos, cada acción tiene este efecto:

| Acción | Efecto en los datos |
|---|---|
| Crear | Inserta el recurso en `DRAFT` y, si la tiene, su ubicación. `version` empieza en 0 |
| Editar | Solo en `DRAFT`. Sustituye los campos editables; `updated_at` y `version` se actualizan |
| Publicar | `status = 'PUBLISHED'` y `published_at` con la fecha actual. Un evento asíncrono calcula el vector, el texto léxico y la clasificación en `resource_embeddings`. Publicar por la API un recurso ya publicado renueva `published_at` y su indexación |
| Retirar | Vuelve a `DRAFT`. Un evento asíncrono elimina la entrada del índice |
| Eliminar | Solo en `DRAFT`. Borrado físico; la base de datos borra en cascada ubicación, adjuntos, entrada del índice y marcas de interés |
| Caducar | No cambia el estado. La vista `published_resources` excluye los recursos con `last_registration_date` anterior a hoy |

Un recurso **publicado y vigente** cumple `status = 'PUBLISHED'` y tiene `last_registration_date` vacía o igual o posterior a hoy. El catálogo compartido, la búsqueda y la herramienta de búsqueda de Gaia usan esa vista.

Los borrados son físicos: no hay borrado lógico. El historial de cada cambio queda en la auditoría.

## Integridad referencial

Todas las relaciones tienen clave foránea, con una política de borrado acorde con la regla de negocio:

| Relación | Al borrar el registro referenciado |
|---|---|
| Recurso → entidad; pertenencia → entidad | Se rechaza: borrar una entidad no arrastra sus recursos ni su equipo |
| Pertenencia, recursos de interés, conversaciones y enlaces → cuenta | Se borran con la cuenta |
| Ubicación, adjuntos, entrada del índice y marcas de interés → recurso | Se borran con el recurso |

Además, la base de datos comprueba las reglas principales del dominio: valores de las taxonomías, longitudes máximas, fecha de publicación obligatoria en los recursos publicados, coherencia de las fechas de inscripción, coordenadas dentro de rango, y tipo, tamaño y número máximo de adjuntos. El detalle está en el [diccionario de datos](../anexos/diccionario-datos.md#5-reglas-del-dominio-en-la-base-de-datos).

## Auditoría y trazabilidad

La auditoría se guarda en un esquema propio de la base de datos (`audit`), separado de los datos de negocio, y registra la actividad en dos niveles complementarios. 

El **historial de cambios** recoge, fila a fila, qué cambió y quién lo cambió. 

El **registro de actividad** recoge las acciones de negocio con su significado (publicar un recurso, invitar a una profesional). 

Ambos se enlazan con el identificador de la petición que originó cada cambio, de modo que una acción se puede seguir desde la respuesta de la API hasta los datos modificados.

| Tabla | Qué guarda | Cómo se rellena |
|---|---|---|
| `audit.change_log` | Cada alta, cambio o borrado de una fila de las tablas principales: operación, columnas modificadas con su valor anterior y nuevo, actor e identificador de la petición | *Triggers* de la base de datos, para cualquier cambio, venga de donde venga |
| `audit.activity_log` | Acciones de negocio: recurso creado, editado, publicado, retirado o eliminado; profesional invitada o dada de baja; entidad creada o editada | La aplicación, en cada caso de uso |

- **Actor:** la cuenta de la petición o un proceso interno (indexación, datos de ejemplo, tareas programadas), junto con el identificador de petición `X-Request-Id`, que también aparece en la respuesta HTTP y en los registros de la API.
- **Solo inserción:** las filas de auditoría no se pueden modificar, borrar ni truncar.
- **Particiones mensuales**, preparadas por una tarea diaria. El plazo de conservación es configurable.
- **No se registran** el hash de la contraseña, las columnas derivadas ni el índice de búsqueda.

## Información geográfica

Cada recurso puede tener una ubicación: la dirección del lugar donde se ofrece el servicio. Se guarda de dos formas complementarias: como texto estructurado (dirección, municipio, provincia), que sirve para mostrarla y para filtrar por ciudad, y como un punto geográfico, que permite buscar recursos dentro de un área del mapa.

- La ubicación de un recurso guarda la dirección introducida y la formateada, sus componentes (vía, número, código postal, municipio, provincia, comunidad autónoma y país), la latitud y la longitud.
- La geocodificación la hace la aplicación web con CartoCiudad. La API guarda las coordenadas recibidas y la base de datos genera el punto PostGIS (`geom`).
- La ciudad y la provincia tienen además una versión normalizada (minúsculas, sin acentos), que es la clave de los filtros por ciudad.
- La búsqueda filtra por un rectángulo geográfico con `ST_Covers` ([ficha F06](F06-inteligencia-artificial.md)).
- Las direcciones son de servicios, no de personas.

## Representaciones vectoriales

Para buscar por significado y no solo por palabras exactas, cada recurso publicado se representa también como un vector numérico (*embedding*).

Estos vectores no forman parte de la ficha: se calculan automáticamente al publicar y se guardan en una tabla aparte, `resource_embeddings`, junto con el texto a partir del cual se calcularon y la clasificación que genera la IA.

| Columna de `resource_embeddings` | Contenido |
|---|---|
| `embedded_text` | Documento de búsqueda: título, descripción corta, intención, tipo, modalidad, descripción, requisitos y documentación |
| `embedding` | Vector de 1536 dimensiones de `text-embedding-3-small`, con índice HNSW (coseno) |
| `lexical_tsv` | Texto léxico para la búsqueda de texto completo, con índice GIN |
| `intent_type`, `audiences`, `needs`, `topic_terms` | Clasificación derivada por IA |
| `model_name`, `document_version` | Modelo con el que se generó el vector y versión del documento de búsqueda con la que se construyó |

El índice es una **proyección derivada** de los recursos publicados. Se actualiza al publicar y retirar y los vectores son propios del modelo que los generó: cambiar de modelo implica volver a vectorizar el catálogo.

## Categorías de datos

Los datos de la plataforma se agrupan en cuatro categorías según su naturaleza y su tratamiento: los que describen el catálogo, los que identifican a quién accede, los que genera la IA a partir de los anteriores y los que registran la actividad.

| Categoría | Contenido | Datos personales |
|---|---|---|
| **Datos de negocio** | Entidades, recursos, ubicaciones y metadatos de adjuntos | Contacto de entidades y recursos, que puede ser nominativo |
| **Identidad y acceso** | Cuentas, pertenencias, enlaces de un solo uso y recursos de interés | Email y nombre de las profesionales; credencial guardada solo como hash |
| **Derivados de IA** | Índice de búsqueda (vector, texto léxico y clasificación) y conversaciones con Gaia | El texto de las conversaciones es libre y puede describir la situación de personas atendidas: se trata como potencialmente sensible |
| **Auditoría** | Historial de cambios y registro de actividad | Valores anteriores y nuevos de cada cambio y cuenta que lo hizo |

## Datos potencialmente intercambiables

Los datos con más interés para otro sistema son los que describen la oferta de la red: los recursos publicados y las entidades que los ofrecen. Para intercambiarlos hacen falta un **identificador** común a ambos sistemas y una **marca de cambio** que indique si el dato ha cambiado; la tabla resume qué ofrece el modelo en cada caso.

| Datos | Identificador | Marcas de cambio | Observaciones para una integración |
|---|---|---|---|
| Recursos publicados y vigentes, con ubicación y entidad | UUID del recurso | `published_at` en la API; `updated_at` y `version` solo en la base de datos | Es el dato con más valor para otros sistemas. Un recurso publicado no se edita sin retirarlo, así que `published_at` marca su última versión publicada |
| Entidades (ficha pública y logo) | UUID; nombre único normalizado | `updated_at` y `version`, solo en la base de datos | El nombre normalizado sirve para emparejar entidades entre sistemas |
| Taxonomías | Valores cerrados | Cambian con las migraciones | Necesitan una tabla de correspondencia con las taxonomías del otro sistema |
| Adjuntos de recursos publicados | UUID del adjunto | Inmutables | Se entregan mediante una URL pública y permanente del servicio de almacenamiento |
| Profesionales | UUID de cuenta; email único | `updated_at`, `version` | Datos personales: su intercambio requiere una base legal y una finalidad definidas |
| Conversaciones de Gaia y auditoría | — | — | No se consideran datos de intercambio |

Las bajas son borrados físicos sin evento asociado. Los escenarios de intercambio se plantean en la [ficha F10](F10-interoperabilidad.md).

