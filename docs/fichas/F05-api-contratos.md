# F05 · API y contratos

## En resumen

Toda la funcionalidad de ConnectaDona pasa por su **API REST**: 44 operaciones en 35 rutas, con cuerpos JSON, *streaming* con Server-Sent Events para Gaia y una especificación **OpenAPI 3.1** generada a partir del código (anexo, pendiente de autorización (ver [Anexos](../anexos/index.md))).

Es la API de la propia aplicación web (*backend for frontend*): sus operaciones y respuestas se ajustan a las pantallas, y se autentica con el token de sesión de una profesional. No es una API pública de integración. El [último apartado](#alcance-para-una-integración) distingue lo que existe, lo que se puede reutilizar y lo que habría que adaptar para una integración entre sistemas.

## Arquitectura de la API REST

La API sigue las convenciones habituales de una API REST sobre HTTPS.

| Aspecto | Descripción |
|---|---|
| Estilo | REST sobre HTTPS, con cuerpos JSON en UTF-8 |
| Tecnología | Spring Boot 3.5 sobre Java 21; especificación generada con springdoc-openapi |
| Prefijos | `/auth/**` (acceso), `/backoffice/**` (gestión, búsqueda y asistente), `/resources/**` (catálogo publicado y recursos de interés) |
| Formatos | JSON; `multipart/form-data` para subir adjuntos, PDF y logos; `text/event-stream` para Gaia; redirección 302 para abrir y descargar adjuntos |
| Convenciones | Altas con `201 Created` y el identificador en la cabecera `Location`; edición con `PUT` de sustitución completa; borrados con `204 No Content` |
| Trazabilidad | Cada respuesta lleva la cabecera `X-Request-Id`, que también figura en los registros y en la auditoría |
| Salud | `GET /actuator/health` |

## Autenticación y autorización

Cada petición se identifica con un token que se obtiene al iniciar sesión, y la API decide en cada operación si está permitida.

| Aspecto | Descripción |
|---|---|
| Obtención del token | `POST /auth/login` con email y contraseña |
| Envío | Cabecera `Authorization: Bearer <token>`; la API no usa cookies de sesión |
| Token | JWT firmado por la propia API, con 8 horas de validez y sin token de refresco. Contiene la cuenta y su rol de plataforma; la entidad y el rol en ella se resuelven en el servidor en cada petición |
| Autorización | Políticas de acceso centralizadas por rol, entidad y tipo de objeto, con denegación por defecto ([ficha F07](F07-seguridad-privacidad.md)) |
| Permisos en las respuestas | `GET /backoffice/me`, el detalle de un recurso y el listado del equipo incluyen `permissions` con las acciones que la persona conectada puede hacer |
| Errores | `401` sin token o con token no válido o caducado; `403` sin permiso para la operación |

<!-- diagrama: autenticacion -->
```mermaid
%% Autenticación, petición autenticada y streaming del asistente
sequenceDiagram
  autonumber
  actor U as Profesional
  participant W as Aplicación web
  participant A as API (Spring Security)
  participant DB as PostgreSQL

  rect rgba(200,220,255,0.25)
  Note over U,DB: Inicio de sesión
  U->>W: Email y contraseña
  W->>A: POST /auth/login
  A->>DB: Busca la cuenta y comprueba la contraseña
  A-->>W: 200 {token, accountId, email, globalRoles}
  Note over W: Token JWT válido durante 8 horas
  end

  rect rgba(200,255,200,0.25)
  Note over U,DB: Petición autenticada
  W->>A: GET /resources/published<br/>Authorization: Bearer token
  A->>A: Verifica firma y caducidad del token
  A->>DB: Resuelve entidad y rol de la usuaria
  A->>DB: Ejecuta la operación
  A-->>W: 200 JSON
  end

  rect rgba(255,235,200,0.25)
  Note over U,DB: Respuesta del asistente en streaming (SSE)
  W->>A: POST /backoffice/assistant/chat/reply/stream<br/>Authorization: Bearer token
  A-->>W: event: session {sessionId}
  loop Mientras se genera la respuesta
    A-->>W: event: delta {text}
  end
  A-->>W: event: done {sessionId}
  end
```

*Figura 1. Inicio de sesión, petición autenticada y respuesta de Gaia en streaming ([SVG](../assets/diagrams/autenticacion.svg)).*

## Operaciones por capacidad de negocio

Las 44 operaciones se agrupan en siete capacidades de negocio, cada una atendida por un módulo del backend.

<!-- diagrama: mapa-api -->
```mermaid
%% ConnectaDona — Mapa de la API: rutas agrupadas por el módulo del backend que las atiende
flowchart TB

  subgraph G1["Cuentas, entidades y tablero"]
    direction LR
    M1["<b>Cuentas</b><br/><br/>/auth/login<br/>/auth/forgot-password<br/>/auth/password-links/{token}<br/>/backoffice/me/**<br/>perfil · contraseña"]
    M2["<b>Entidades y equipo</b><br/><br/>/backoffice/organizations/**<br/>/backoffice/techs/**<br/>logo · invitar · reenviar · baja"]
    M6["<b>Tablero</b><br/><br/>/backoffice/dashboard<br/>métricas de entidades<br/>y recursos"]
    M1 ~~~ M2 ~~~ M6
  end

  subgraph G2["Recursos, búsqueda y asistente"]
    direction LR
    M3["<b>Recursos sociales</b><br/><br/>/backoffice/resources/**<br/>publicar · retirar · ficheros · IA<br/>/backoffice/resources/search/**<br/>/backoffice/locations/**<br/>/resources/published"]
    M4["<b>Recursos de interés</b><br/><br/>/resources/favorites<br/>/resources/{id}/favorite"]
    M5["<b>Asistente Gaia</b><br/><br/>/backoffice/assistant/chat/**<br/>respuesta en streaming (SSE)"]
    M3 ~~~ M4 ~~~ M5
  end

  G1 ~~~ G2
```

*Figura 2. Grupos de rutas y módulos que los atienden ([SVG](../assets/diagrams/mapa-api.svg)).*

| Capacidad | Qué permite | Operaciones |
|---|---|---|
| **Catálogo y descubrimiento** | Consultar los recursos publicados y vigentes con filtros (`GET /resources/published`), buscar en lenguaje natural (`GET /backoffice/resources/search/semantic`), autocompletar ciudades y gestionar los recursos de interés | 6 |
| **Gestión de recursos** | Crear, consultar, editar, eliminar, publicar y retirar recursos; buscar en el catálogo de la propia entidad; obtener una propuesta de ficha con IA a partir de texto, URL o PDF | 9 |
| **Adjuntos** | Listar, subir, abrir, descargar y borrar los ficheros de un recurso | 5 |
| **Entidades** | Alta de entidades, ficha con sus recursos publicados, edición, logo, listado y autocompletado | 7 |
| **Profesionales** | Equipo de una entidad, alta por invitación, reenvío de la invitación y baja | 6 |
| **Acceso y perfil** | Inicio de sesión, enlaces de un solo uso para elegir contraseña, datos y permisos de la persona conectada, perfil, contraseña y métricas del tablero | 8 |
| **Asistente Gaia** | Respuesta completa o en *streaming* y borrado de una conversación | 3 |

La lista completa de rutas, parámetros y esquemas está en el anexo OpenAPI (pendiente de autorización, ver [Anexos](../anexos/index.md)).

## Modelos de intercambio

Estos son los objetos JSON que la API recibe y devuelve con más frecuencia.

| Modelo | Campos principales |
|---|---|
| **Recurso** (alta y edición) | `organizationId`*, `title`*, `shortDescription`*, `description`*, `type`*, `modality`*, `webUrl`, `requirements[]`, `documentation[]`, `location`, `irregularAdministrativeAdmission`, `registrationStartDate`, `lastRegistrationDate`, `responsibleContact{name, email, phone}` |
| **Recurso** (detalle) | Los anteriores, más `id`, `status`, `publishedAt`, `organization{id, name}`, `organizationImageUrl` y `permissions` |
| **Fila del catálogo** | `id`, `title`, `shortDescription`, `webUrl`, `organizationId`, `organizationName`, `organizationImageUrl`, `type`, `modality`, `city`, `province` (y sus formas normalizadas), `publishedAt`, `lastRegistrationDate`, `irregularAdministrativeAdmission`, `isFavorite` |
| **Resultado de búsqueda semántica** | `id`, `title`, `shortDescription`, `webUrl`, `type`, `modality`, `status`, `city`, `province` (y sus formas normalizadas), `organizationId`, `organizationName`, `organizationImageUrl`, `score` y la clasificación derivada: `intentType`, `audiences[]`, `needs[]`, `topicTerms[]` |
| **Ubicación** | `lat`*, `lng`*, `rawAddress`*, `city`*, `province`*, y opcionalmente `formattedAddress`, `streetName`, `streetNumber`, `postalCode`, `municipality`, `autonomousCommunity`, `country` |
| **Entidad** | `id`, `name`, `status`, `email`, `phone`, `url`, `description`, `imageUrl` |
| **Adjunto** | `id`, `originalFilename`, `displayName`, `contentType`, `extension`, `sizeBytes`, `publicUrl`, `downloadUrl`, `createdAt` |

`*` = obligatorio en la petición. Las fechas van en ISO-8601 y las fechas de calendario, como `AAAA-MM-DD`. El estado de un recurso no se envía: cambia con las operaciones de publicar y retirar. La correspondencia de estos modelos con las tablas está en la [ficha F04](F04-arquitectura-datos.md#un-recurso-de-ejemplo).

## Ejemplos representativos

Los ejemplos usan datos ficticios.

**Iniciar sesión.**

```http
POST /auth/login
Content-Type: application/json

{ "email": "usuaria@example.org", "password": "********" }
```

```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9…",
  "accountId": "6f1c2a4e-0b7d-4c1a-9e3f-2d5b8a7c9e10",
  "email": "usuaria@example.org",
  "globalRoles": ["USER"]
}
```

**Consultar el catálogo publicado con filtros.**

```http
GET /resources/published?type=TRAINING&modality=ONLINE,HYBRID&cityNormalized=badalona&provinceNormalized=barcelona&page=0&size=10&sort=publishedAt,desc
Authorization: Bearer <token>
```

```json
{
  "content": [
    {
      "id": "3d9f6b1e-8c2a-4e57-a1d0-5b7c9e2f4a61",
      "title": "Programa de competències digitals per a dones",
      "shortDescription": "Formació pràctica en eines digitals per a la recerca de feina.",
      "type": "TRAINING",
      "modality": "HYBRID",
      "city": "Badalona",
      "cityNormalized": "badalona",
      "province": "Barcelona",
      "provinceNormalized": "barcelona",
      "organizationId": "11111111-1111-1111-1111-111111111111",
      "organizationName": "Associació Exemple",
      "organizationImageUrl": "https://imatges.exemple.org/logo.png",
      "publishedAt": "2027-01-08T09:30:00Z",
      "lastRegistrationDate": "2027-02-15",
      "irregularAdministrativeAdmission": true,
      "isFavorite": false
    }
  ],
  "totalElements": 1,
  "totalPages": 1,
  "number": 0,
  "size": 10
}
```

*(Respuesta abreviada: la página incluye además otros campos de paginación de Spring Data.)*

**Buscar en lenguaje natural.**

```http
GET /backoffice/resources/search/semantic?q=dona%20en%20atur%20que%20vol%20millorar%20les%20compet%C3%A8ncies%20digitals&provinceNormalized=barcelona&cityNormalized=badalona&page=0&size=5
Authorization: Bearer <token>
```

```json
{
  "content": [
    {
      "id": "3d9f6b1e-8c2a-4e57-a1d0-5b7c9e2f4a61",
      "title": "Programa de competències digitals per a dones",
      "type": "TRAINING",
      "modality": "HYBRID",
      "city": "Badalona",
      "organizationName": "Associació Exemple",
      "score": 0.71,
      "intentType": "TRAINING",
      "audiences": ["ADULTS"],
      "needs": ["EMPLOYMENT", "DIGITAL_SKILLS"],
      "topicTerms": ["competències digitals", "recerca de feina"]
    }
  ],
  "page": 0,
  "size": 5,
  "totalElements": 1,
  "totalPages": 1
}
```

*(Respuesta abreviada: cada resultado incluye también los campos listados en los modelos de intercambio.)*

**Crear un recurso** (nace en borrador).

```http
POST /backoffice/resources
Authorization: Bearer <token>
Content-Type: application/json

{
  "organizationId": "11111111-1111-1111-1111-111111111111",
  "title": "Programa de competències digitals per a dones",
  "shortDescription": "Formació pràctica en eines digitals per a la recerca de feina.",
  "description": "### Què és\nUn programa de sis setmanes…",
  "type": "TRAINING",
  "modality": "HYBRID",
  "requirements": ["Dones majors de 18 anys", "Estar en situació d'atur"],
  "documentation": ["Document d'identitat"],
  "irregularAdministrativeAdmission": true,
  "registrationStartDate": "2027-01-10",
  "lastRegistrationDate": "2027-02-15",
  "location": { "lat": 41.4500, "lng": 2.2470, "rawAddress": "Carrer Exemple 10, Badalona", "city": "Badalona", "province": "Barcelona" },
  "responsibleContact": { "name": "Servei d'orientació laboral", "email": "orientacio@example.org", "phone": "+34 600 000 000" }
}
```

```http
HTTP/1.1 201 Created
Location: /backoffice/resources/3d9f6b1e-8c2a-4e57-a1d0-5b7c9e2f4a61
```

## Validación, filtros, paginación y errores

**Validación.** Las peticiones se validan de forma declarativa (campos obligatorios, formatos, patrones) y con las reglas del dominio (longitudes, coherencia de fechas, valores de las taxonomías); un incumplimiento responde `400` con el detalle por campo. La base de datos aplica de nuevo las reglas principales ([ficha F04](F04-arquitectura-datos.md#integridad-referencial)).

**Filtros.** Los listados del catálogo y la búsqueda semántica comparten los mismos criterios:

| Filtro | Formato |
|---|---|
| Texto | `q`; en la búsqueda semántica, la consulta en lenguaje natural |
| Tipo y modalidad | En el catálogo, listas separadas por comas (`type=TRAINING,ORIENTATION`); en la búsqueda semántica, un solo valor (`resourceType`, `modality`) |
| Ciudad | `cityNormalized` y `provinceNormalized`, siempre en pares |
| Área geográfica | Rectángulo `north`, `south`, `east`, `west`, siempre los cuatro |
| Situación administrativa | `irregularAdministrativeAdmission` (`true` o `false`) |
| Entidad | `organizationNames`, por nombre |

**Paginación.** Parámetros `page` (desde 0) y `size`, con 10 elementos por defecto. Hay cuatro formas de página según la operación: la de Spring Data en los listados (máximo de 20 o 50 elementos, según la operación, y `size` mayor se recorta), una página simple en la ficha de una entidad, la página de la búsqueda semántica (hasta 50; un `size` mayor se rechaza) y listas acotadas en los autocompletados. La ordenación usa `sort=campo,dirección` sobre una lista cerrada de campos.

**Errores.** Todos comparten el mismo cuerpo, y los clientes los distinguen por el código HTTP; el texto de `message` y `errors` es descriptivo y no está localizado de forma homogénea:

```json
{
  "message": "Validation failed",
  "status": 400,
  "errors": { "title": "Title must not be blank" },
  "path": "/backoffice/resources",
  "timestamp": 1796637600000
}
```

| Código | Uso |
|---|---|
| 400 | Validación o argumento no válido |
| 401 | Credenciales no válidas, o token ausente o caducado |
| 403 | Operación no permitida para el rol o la entidad |
| 404 | Elemento no encontrado |
| 409 | Conflicto de estado (por ejemplo, editar un recurso publicado) o duplicado (nombre de entidad, email de cuenta) |
| 410 | Enlace de un solo uso ya usado o caducado |
| 422 | Contraseña actual incorrecta al cambiarla |
| 500 | Error inesperado: mensaje genérico y un código de referencia para soporte |

## Contratos existentes

El contrato de la API se describe y se comprueba de tres formas.

| Contrato | Descripción |
|---|---|
| Especificación OpenAPI 3.1 | Describe la API de la aplicación, sin versionado ni garantía de compatibilidad entre versiones. Generada a partir del código (anexo, pendiente de autorización (ver [Anexos](../anexos/index.md))). La documentación interactiva (Swagger UI) no está disponible en producción. El esquema de seguridad se declara de forma global, aunque el inicio de sesión y la recuperación de acceso son públicos, y algunos `operationId` llevan sufijos generados (`_1`) |
| Pruebas de API | Las pruebas de aceptación ejercen las operaciones contra la aplicación completa, y una prueba de contrato con JSON Schema comprueba la respuesta del detalle de una entidad ([ficha F08](F08-quality-engineering.md)) |
| *Streaming* de Gaia | Eventos SSE `session`, `delta`, `done` y `error`. Gaia está en beta y el formato de su respuesta puede cambiar |

## Alcance para una integración

La tabla distingue lo que existe hoy, lo que se podría reutilizar y lo que habría que adaptar para que otro sistema use la API.

| Nivel | Situación |
|---|---|
| **API existente** | La API de la aplicación web: operaciones por pantalla, autenticación con el token de una profesional, especificación OpenAPI generada. Es la que se describe en esta ficha |
| **Capacidades reutilizables** | La consulta del catálogo publicado con filtros, la búsqueda semántica y geográfica, el detalle de recursos y entidades, y la creación de recursos en borrador. Usan identificadores UUID permanentes y comparten filtros con la aplicación web; sus modelos son los de la aplicación y pueden cambiar con ella. La API no aplica el indicador de calidad que la interfaz exige para publicar |
| **Adaptaciones necesarias** | Una identidad propia para cada sistema, con permisos acotados y revocables; un contrato estable y versionado, con un modelo único de paginación y errores; límites de uso por cliente; y, si un escenario lo requiere, la notificación de cambios y la consulta de modificaciones. |

Hoy, un sistema externo solo podría usar la API con la sesión de una profesional. **Las credenciales personales no son un mecanismo adecuado de integración entre sistemas**: concentran los privilegios de una persona, no se pueden acotar ni rotar de forma independiente y mezclan en la auditoría las acciones humanas con las automáticas. Los escenarios en los que estas adaptaciones tendrían sentido se plantean en la [ficha F10](F10-interoperabilidad.md).

