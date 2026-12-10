# Anexo · Diccionario de datos

Diccionario de la base de datos de la versión técnica de referencia (migraciones Flyway V1–V10). El esquema físico completo, generado a partir de esas migraciones, está en el anexo `esquema-fisico.sql` (pendiente de autorización). Ningún apartado contiene registros reales.

## 1. Tablas

| Tabla | Qué representa |
|---|---|
| `accounts` | Cuenta de acceso de una profesional o de la administración de plataforma |
| `organizations` | Entidad social |
| `organization_memberships` | Pertenencia de una cuenta a una entidad, con su rol y su nombre visible |
| `social_resources` | Recurso social del catálogo |
| `resource_locations` | Dirección y coordenadas de un recurso (0 o 1 por recurso) |
| `resource_files` | Metadatos de los ficheros adjuntos a un recurso |
| `account_favorite_resources` | Recursos de interés marcados por cada profesional |
| `resource_embeddings` | Índice de búsqueda: vector, texto léxico y clasificación derivada de cada recurso publicado |
| `assistant_conversations` | Conversaciones con Gaia: a qué profesional pertenecen y cuándo caducan |
| `spring_ai_chat_memory` | Mensajes recientes de cada conversación con Gaia |
| `account_links` | Enlaces de un solo uso para activar una cuenta invitada o restablecer la contraseña |

Todas las tablas se crean con migraciones de Flyway. Además, la vista `published_resources` devuelve los recursos publicados y vigentes, y el esquema `audit` guarda la auditoría (apartado 6).

### Campos principales

**Oblig.** = la base de datos exige valor (`NOT NULL`). Las tablas principales tienen además `created_at`, `updated_at` (automáticas) y `version` (se incrementa en cada cambio).

#### Entidad (`organizations`)

| Campo | Tipo | Oblig. | Significado | Valores permitidos |
|---|---|---|---|---|
| `id` | uuid | Sí | Identificador | UUID v4 generado en el servidor |
| `name` | varchar(255) | Sí | Nombre visible | 1–100 caracteres; único sin distinguir acentos ni mayúsculas |
| `name_normalized` | text | — | Nombre normalizado para búsqueda; columna generada por la base de datos | Minúsculas, sin acentos ni signos |
| `status` | varchar(255) | Sí | Estado | `ACTIVE`, `INACTIVE` |
| `email` | varchar(100) | No | Email de contacto de la entidad | Formato email |
| `phone` | varchar(20) | No | Teléfono de la entidad | `+` opcional y 8–20 dígitos |
| `description` | text | No | Descripción | Hasta 3.000 caracteres |
| `url` | varchar(2048) | No | Web | URL |
| `image_url` | varchar(2048) | No | Logotipo | URL |

#### Cuenta y pertenencia (`accounts`, `organization_memberships`)

Una profesional es la combinación de una cuenta y su pertenencia a una entidad.

| Tabla | Campo | Tipo | Oblig. | Significado | Valores permitidos |
|---|---|---|---|---|---|
| `accounts` | `id` | uuid | Sí | Identificador de la cuenta | UUID v4 |
| `accounts` | `email` | varchar(255) | Sí | Email de acceso | Formato email, en minúsculas; único |
| `accounts` | `password_hash` | varchar(255) | Sí | Hash de la contraseña (BCrypt) | — |
| `accounts` | `status` | varchar(255) | Sí | Estado de la cuenta | `INVITED`, `ACTIVE` |
| `accounts` | `global_role` | varchar(255) | Sí | Rol de plataforma | `USER` (por defecto), `PLATFORM_ADMIN` |
| `organization_memberships` | `id` | uuid | Sí | Identificador de la pertenencia | UUID v4 |
| `organization_memberships` | `organization_id` | uuid | Sí | Entidad | Clave foránea a `organizations` |
| `organization_memberships` | `account_id` | uuid | Sí | Cuenta | Clave foránea a `accounts`; única: una entidad por profesional |
| `organization_memberships` | `name` | varchar(255) | Sí | Nombre y apellidos de la profesional | 2–100 caracteres |
| `organization_memberships` | `role` | varchar(255) | Sí | Rol en la entidad | `ORG_TECHNICIAN`, `ORG_COORDINATOR` |

#### Recurso social (`social_resources`)

| Campo | Tipo | Oblig. | Significado | Valores permitidos |
|---|---|---|---|---|
| `id` | uuid | Sí | Identificador | UUID v4 |
| `organization_id` | uuid | Sí | Entidad propietaria | Clave foránea a `organizations` |
| `title` | varchar(255) | Sí | Título | 1–100 caracteres |
| `title_normalized` | text | — | Título normalizado; columna generada | Minúsculas, sin acentos |
| `short_description` | varchar(255) | Sí | Resumen | 1–255 caracteres |
| `description` | text | No | Descripción detallada, en Markdown | Texto libre |
| `type` | varchar(255) | Sí | Tipo de recurso | Ver apartado 2 |
| `modality` | varchar(255) | Sí | Modalidad | `ONLINE`, `OFFLINE`, `HYBRID` |
| `status` | varchar(255) | Sí | Estado editorial | `DRAFT` (por defecto), `PUBLISHED` |
| `requirements` | jsonb | Sí | Requisitos de acceso | Lista JSON (por defecto vacía) de textos de 1–200 caracteres |
| `documentation` | jsonb | Sí | Documentación necesaria | Lista JSON (por defecto vacía) de textos de 1–200 caracteres |
| `irregular_administrative_admission` | boolean | Sí | Admite a personas en situación administrativa irregular | `true` / `false` (por defecto `false`) |
| `registration_start_date` | date | No | Inicio de inscripción | Anterior o igual al fin |
| `last_registration_date` | date | No | Fin de inscripción; determina la caducidad | Fecha |
| `web_url` | varchar(255) | No | Web del recurso | URL |
| `contact_name` | varchar(255) | No | Persona o servicio de contacto | Texto libre |
| `contact_email` | varchar(255) | No | Email de contacto | Formato email |
| `contact_phone` | varchar(255) | No | Teléfono de contacto | 6–20 caracteres: dígitos, espacios y `+-().` |
| `published_at` | timestamptz | No | Última publicación | Obligatorio si el estado es `PUBLISHED` |

#### Ubicación del recurso (`resource_locations`)

La interfaz geocodifica la dirección con un servicio público (CartoCiudad) y la API guarda las coordenadas recibidas. Las direcciones son de servicios, no de personas.

| Campo | Tipo | Oblig. | Significado | Valores permitidos |
|---|---|---|---|---|
| `id` | uuid | Sí | Identificador | UUID v4 |
| `resource_id` | uuid | Sí | Recurso | Clave foránea a `social_resources`; única |
| `raw_address` | text | Sí | Dirección introducida | No vacía |
| `formatted_address` | text | Sí | Dirección formateada | Por defecto, la introducida |
| `street_name`, `street_number`, `postal_code` | varchar | No | Vía, número y código postal | — |
| `city`, `province` | varchar(150) | Sí | Ciudad y provincia | No vacías |
| `city_normalized`, `province_normalized` | varchar(150) | Sí | Versiones normalizadas para filtrar; las calcula la aplicación | Minúsculas, sin acentos |
| `municipality`, `autonomous_community` | varchar(150) | No | Municipio y comunidad autónoma | — |
| `country` | varchar(100) | Sí | País | Por defecto `España` |
| `latitude`, `longitude` | double precision | Sí | Coordenadas WGS84 | −90..90 y −180..180 |
| `geocoding_provider` | varchar(50) | Sí | Origen de la geocodificación | `FRONTEND` (por defecto) |
| `geom` | geometry(Point, 4326) | — | Punto PostGIS calculado a partir de las coordenadas, con índice espacial | Columna generada |

#### Fichero adjunto (`resource_files`)

El adjunto pertenece al recurso y solo al recurso: se borra con él y se conserva aunque se dé de baja la cuenta que lo subió.

| Campo | Tipo | Oblig. | Significado | Valores permitidos |
|---|---|---|---|---|
| `id` | uuid | Sí | Identificador | UUID v4 |
| `resource_id` | uuid | Sí | Recurso | Clave foránea a `social_resources` |
| `storage_provider` | varchar(255) | Sí | Servicio de almacenamiento | `cloudinary` |
| `storage_environment` | varchar(255) | Sí | Entorno de almacenamiento | Según la configuración |
| `storage_key` | varchar(255) | Sí | Clave del fichero en el almacenamiento, única | Clave opaca, separada por entorno |
| `public_url` | varchar(255) | No | URL de entrega | URL |
| `original_filename`, `display_name` | varchar(255) | Sí | Nombre original y nombre visible | — |
| `content_type`, `extension` | varchar(255) | Sí | Tipo MIME y extensión | PDF, JPEG, PNG, DOC, DOCX |
| `size_bytes` | bigint | Sí | Tamaño | De 1 byte a 10 MB |
| `created_at` | timestamptz | Sí | Fecha de subida | Automática |

Un recurso admite hasta 5 ficheros. Después de subirlo, un fichero no se modifica: solo se puede borrar.

#### Tablas de apoyo

| Tabla | Contenido |
|---|---|
| `account_favorite_resources` | Clave compuesta (cuenta, recurso) y fecha en que se marcó |
| `resource_embeddings` | Una fila por recurso publicado: texto indexado, vector de 1536 dimensiones (índice HNSW, similitud de coseno), texto léxico para la búsqueda de texto completo (índice GIN), modelo y versión del documento de búsqueda, copia del tipo y la modalidad, y clasificación derivada (apartado 2). Se genera al publicar y se elimina al retirar |
| `assistant_conversations` | Identificador de la conversación, cuenta a la que pertenece, último mensaje y fecha de caducidad (por defecto, 30 días desde el último mensaje) |
| `spring_ai_chat_memory` | Mensajes de cada conversación con Gaia: texto, emisor (`USER`, `ASSISTANT`, `SYSTEM`, `TOOL`) y momento. Se conservan los 20 más recientes por conversación |
| `account_links` | Cuenta, propósito (`INVITATION`, 7 días; `PASSWORD_RESET`, 1 hora), **huella SHA-256** del enlace (nunca el enlace), creación, caducidad y uso. Fuera de la auditoría de cambios: el registro de actividad anota que se envió o usó un enlace, no el enlace |

## 2. Taxonomías

Las taxonomías son las listas cerradas de valores que clasifican los datos: tipo de recurso, modalidad, estados y roles. Se guardan como texto en mayúsculas. Además, al publicar un recurso, la IA genera una clasificación adicional (públicos, necesidades, intención) que solo se usa para mejorar la búsqueda.

| Taxonomía | Campo | Valores |
|---|---|---|
| Tipo de recurso | `social_resources.type` | `TRAINING` (formación) y `ORIENTATION` (orientación) |
| Modalidad | `social_resources.modality` | `ONLINE`, `OFFLINE` (presencial), `HYBRID` |
| Estado de recurso | `social_resources.status` | `DRAFT`, `PUBLISHED`. No hay estados de revisión ni de archivo |
| Estado de cuenta | `accounts.status` | `INVITED`, `ACTIVE` |
| Rol de plataforma | `accounts.global_role` | `USER`, `PLATFORM_ADMIN` |
| Rol en la entidad | `organization_memberships.role` | `ORG_TECHNICIAN`, `ORG_COORDINATOR` |
| Estado de entidad | `organizations.status` | `ACTIVE`, `INACTIVE` (este último sin uso en la aplicación) |

**Clasificación derivada por IA.** Al publicar un recurso, un modelo de lenguaje lo clasifica y el resultado se guarda solo en el índice semántico. Sirve para mejorar la búsqueda; no se edita ni se muestra como dato de la ficha.

| Señal | Valores |
|---|---|
| Intención | `TRAINING`, `ORIENTATION`, `UNKNOWN` |
| Públicos | `YOUTH`, `ADULTS`, `FAMILIES`, `OLDER_PEOPLE`, `NEWCOMERS`, `CAREGIVERS` |
| Necesidades | `EMPLOYMENT`, `HOUSING`, `FOOD`, `DOCUMENTATION`, `EDUCATION`, `CARE`, `EMOTIONAL_SUPPORT`, `DIGITAL_SKILLS` |
| Términos temáticos | Texto libre |

## 3. Identificadores, marcas de tiempo y versión

- Todas las claves primarias son **UUID v4 generados en el servidor**. Son estables y no cambian durante la vida del registro.
- Claves naturales únicas: el email de la cuenta (sin distinguir mayúsculas), el nombre de la entidad (sin distinguir acentos ni mayúsculas), la cuenta en `organization_memberships` (una entidad por profesional), `resource_locations.resource_id` y `resource_files.storage_key`.

| Tabla | Clave primaria | Alta | Modificación | Versión | Otras |
|---|---|---|---|---|---|
| `accounts` | UUID | `created_at` | `updated_at` | `version` | — |
| `organizations` | UUID | `created_at` | `updated_at` | `version` | — |
| `organization_memberships` | UUID | `created_at` | `updated_at` | `version` | — |
| `social_resources` | UUID | `created_at` | `updated_at` | `version` | `published_at` (última publicación) |
| `resource_locations` | UUID | `created_at` | `updated_at` | — | — |
| `resource_files` | UUID | `created_at` | — | — | Inmutable |
| `account_favorite_resources` | (cuenta, recurso) | `created_at` | — | — | — |
| `resource_embeddings` | UUID del recurso | `created_at` | `updated_at` | — | `document_version` |
| `assistant_conversations` | Identificador de sesión | `created_at` | `last_message_at` | — | `expires_at` |
| `spring_ai_chat_memory` | Secuencia | `timestamp` de cada mensaje | — | — | — |
| `account_links` | UUID | `created_at` | — | — | `expires_at`, `used_at` |

- `updated_at` y `version` los mantiene la base de datos con *triggers*: `version` aumenta en uno con cada cambio.
- Los borrados son físicos; no hay borrado lógico. El historial de cada cambio queda en la auditoría.

## 4. Integridad referencial

La base de datos garantiza que ninguna referencia apunta a un registro inexistente. Cada relación tiene una política de borrado acorde con la regla de negocio:

| Relación | Al borrar el registro referenciado | Motivo |
|---|---|---|
| Recurso → entidad | Se rechaza | Borrar una entidad es una decisión explícita: no debe arrastrar sus recursos |
| Pertenencia → entidad | Se rechaza | Por el mismo motivo, no debe arrastrar a sus profesionales |
| Pertenencia → cuenta | Se borra la pertenencia | La pertenencia no tiene sentido sin la cuenta |
| Ubicación → recurso | Se borra la ubicación | Es parte del recurso |
| Adjunto → recurso | Se borra el adjunto | El adjunto pertenece solo al recurso, no a quien lo subió |
| Índice de búsqueda → recurso | Se borra la entrada | Es un dato derivado del recurso |
| Recurso de interés → recurso y → cuenta | Se borra la marca | Es una lista personal sobre recursos existentes |
| Conversación de Gaia → cuenta | Se borra la conversación y sus mensajes | La conversación es de la profesional |
| Mensaje de Gaia → conversación | Se borra el mensaje | — |
| Enlace de un solo uso → cuenta | Se borra el enlace | Solo sirve para esa cuenta |

En consecuencia:

- **al borrar un recurso** (solo en borrador) se borran su ubicación, su entrada en el índice, sus adjuntos y las marcas de interés;
- **al dar de baja a una profesional** se borran su cuenta, su pertenencia, sus recursos de interés y sus conversaciones con Gaia; **se conservan** los recursos y adjuntos de su entidad, porque pertenecen a la entidad.

Los ficheros de los adjuntos, que están en el almacenamiento externo, los borra la aplicación cuando se confirma el borrado en la base de datos.

## 5. Reglas del dominio en la base de datos

Además de validarse en la aplicación, estas reglas se comprueban en la base de datos, de modo que ningún proceso puede guardar datos que las incumplan:

| Regla | Cómo |
|---|---|
| Estados, tipos, modalidades y roles válidos | Restricciones `CHECK` con los valores del catálogo de taxonomías |
| Longitudes máximas (título, resumen, nombres, descripción de la entidad) | Restricciones `CHECK`, alineadas con las del dominio |
| Un recurso publicado tiene fecha de publicación | `CHECK (status <> 'PUBLISHED' OR published_at IS NOT NULL)` |
| La fecha de inicio de inscripción no es posterior a la fecha límite | `CHECK` |
| Coordenadas dentro de rango | `CHECK` |
| Adjuntos: tipo de fichero admitido, hasta 10 MB y como máximo 5 por recurso | `CHECK` y un *trigger* que bloquea el recurso para que dos subidas simultáneas no superen el límite |
| Nombre de entidad único sin distinguir acentos ni mayúsculas | Índice único sobre el nombre normalizado |
| Email único sin distinguir mayúsculas | Índice único sobre `lower(email)` |
| Una entidad por profesional | Restricción de unicidad en la pertenencia |
| Vigencia | Vista `published_resources`: recursos publicados con la inscripción abierta. Todas las consultas del catálogo publicado la usan |

## 6. Auditoría

El esquema `audit` registra la actividad sobre los datos:

| Tabla | Qué guarda | Cómo se rellena |
|---|---|---|
| `audit.change_log` | Cada alta, cambio o borrado de una fila de las tablas principales: tabla, fila, operación, columnas modificadas (valor anterior y nuevo), quién lo hizo y el identificador de la petición | *Triggers* de la base de datos, para cualquier cambio, venga de donde venga |
| `audit.activity_log` | Acciones de negocio: recurso creado, editado, publicado, retirado o eliminado; profesional invitada o dada de baja; entidad creada o editada | La aplicación, a partir de cada acción |

- **Quién:** la cuenta de la petición y el tipo de actor: `user`, `system:indexer` (indexación), `system:seed` (datos de ejemplo), `system:audit` (tareas programadas) o `system`. Se acompaña del identificador de petición (`X-Request-Id`), el mismo que aparece en la respuesta y en los logs.
- **Qué no se registra:** el hash de la contraseña, las columnas derivadas y el índice de búsqueda.
- **Solo inserción:** las filas de auditoría no se pueden modificar, borrar ni truncar.
- **Particiones mensuales:** una tarea diaria prepara las del mes actual y el siguiente. El plazo de conservación es configurable; por defecto se conserva todo (plazo pendiente de definir).
