# F07 · Seguridad y privacidad

## En resumen

ConnectaDona autentica a las profesionales con email y contraseña y les emite un token de sesión firmado. Autoriza cada operación en la API mediante **políticas de acceso centralizadas** por rol, entidad y tipo de objeto, con **denegación por defecto**. Cada entidad gestiona su catálogo y su equipo, y comparte con el resto solo lo que publica.

La base de datos registra cada cambio en una auditoría de solo inserción. Todas las comunicaciones usan HTTPS. Los datos personales tratados son los de las profesionales usuarias, los contactos de entidades y recursos y el texto libre de las conversaciones con Gaia, que puede describir la situación de personas atendidas.

## Autenticación

Las profesionales se identifican con su email y una contraseña, y reciben un token de sesión con el que acceden a la API.

| Aspecto | Mecanismo |
|---|---|
| Método | Email y contraseña (`POST /auth/login`) |
| Protección de contraseñas | Hash BCrypt, con el codificador estándar de Spring Security. Política mínima: 8 caracteres, con mayúsculas y minúsculas |
| Token de sesión | JWT firmado por la propia API, con 8 horas de validez y sin token de refresco. Contiene el identificador de la cuenta, su rol de plataforma, las fechas de emisión y caducidad y un identificador único |
| Validación | Spring Security como *OAuth2 Resource Server* sin estado: comprueba firma y caducidad en cada petición |
| Alta de cuentas | Solo por invitación de una coordinadora o de la administración de la plataforma; no hay registro abierto |
| Cambio de contraseña | Desde el perfil, con la contraseña actual |

### Recuperación de acceso y activación de cuentas

Ni la invitación ni la recuperación de acceso envían contraseñas por correo. Las dos usan **enlaces de un solo uso**:

| Propiedad | Comportamiento |
|---|---|
| Validez | 7 días (invitación) y 1 hora (restablecimiento de contraseña) |
| Generación | Valor aleatorio de 256 bits; la base de datos guarda solo su huella SHA-256 |
| Uso | Atómico: un enlace solo se puede usar una vez, aunque se envíe dos veces a la vez. Pedir uno nuevo anula los anteriores |
| Recuperación | La respuesta es la misma exista o no el email. Hay un máximo de enlaces por cuenta y hora, y un aviso por correo después de restablecer la contraseña con un enlace |

<!-- diagrama: flujo-invitacion -->
```mermaid
%% ConnectaDona — Invitación y primer acceso de una profesional
sequenceDiagram
  autonumber
  actor C as Coordinadora<br/>(o administración)
  participant W as Aplicación web
  participant A as API
  participant M as Correo<br/>(Resend)
  actor N as Nueva técnica

  C->>W: Nueva técnica: nombre y email
  W->>A: Alta de profesional en la entidad
  A->>A: Crea la cuenta (estado INVITADA) y la pertenencia
  A->>A: Genera un enlace de activación de un solo uso (7 días)
  A->>M: Envía la invitación con el enlace (sin contraseña)
  M-->>N: Email de invitación
  N->>W: Abre el enlace: «Activa el teu compte»
  W->>A: Comprueba el enlace
  N->>W: Elige su contraseña
  W->>A: Establece la contraseña con el enlace
  A->>A: Consume el enlace y la cuenta pasa a ACTIVA
  N->>W: Inicia sesión con su contraseña
  A-->>W: Sesión de 8 horas
  Note over C,A: Si el enlace caduca o se pierde: «Reenviar invitació» (el anterior deja de funcionar)
```

*Figura 1. Invitación de una nueva profesional y primer acceso ([SVG](../assets/diagrams/flujo-invitacion.svg)).*

## Autorización, roles y permisos

Lo que puede hacer cada profesional depende de dos roles: el que tiene en la plataforma y el que tiene en su entidad.

| Nivel | Roles | Dónde se guarda |
|---|---|---|
| Plataforma | `USER` (profesional) y `PLATFORM_ADMIN` (administración de la plataforma) | En la cuenta y en el token |
| Entidad | `ORG_TECHNICIAN` (técnica) y `ORG_COORDINATOR` (coordinadora) | En la pertenencia de la cuenta a su entidad, en la base de datos |

La API obtiene el rol de plataforma del token y consulta en la base de datos la entidad y el rol en ella en cada petición, de modo que un cambio en la pertenencia se aplica desde la petición siguiente. La matriz de permisos por rol está en la [ficha F02](F02-capacidades-funcionales.md#perfiles-de-usuario-y-responsabilidades).

### Políticas de acceso

Todas las decisiones de permiso se toman en un único punto de la API, siguiendo los pasos de la figura.

<!-- diagrama: control-acceso -->
```mermaid
---
title: "Cómo decide la API si una operación está permitida"
---
flowchart LR
  classDef step fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef ok fill:#e8f4f2,stroke:#0f766e,color:#12302d
  classDef ko fill:#fdecec,stroke:#b42318,color:#2e2230

  P(["Petición HTTPS<br/>Authorization: Bearer token"])
  T{"<b>Autenticación</b><br/>¿ruta pública o<br/>token válido (firma y caducidad)?"}:::step
  D{"<b>Declaración de acceso</b><br/>del endpoint"}:::step
  A["<b>Actor</b><br/>cuenta y rol global (token)<br/>entidad y rol en ella (base de datos)"]:::step
  G{"<b>Política de acceso</b><br/>acción · tipo de objeto<br/>entidad propietaria · estado"}:::step
  OK["Se ejecuta el caso de uso"]:::ok
  E401["401"]:::ko
  E403["403"]:::ko
  RJ["Rechazo<br/>(denegación por defecto)"]:::ko

  P --> T
  T -->|"no"| E401
  T -->|"sí"| D
  D -->|"sin declaración"| RJ
  D -->|"pública o<br/>cualquier sesión"| OK
  D -->|"permiso concreto"| A --> G
  G -->|"permitido"| OK
  G -->|"denegado"| E403
```

*Figura 2. Cómo decide la API si una operación está permitida ([SVG](../assets/diagrams/control-acceso.svg)).*

- **Una sola fuente de reglas.** Un módulo de políticas de acceso decide si un actor puede hacer una acción concreta sobre un recurso, una entidad o una profesional, teniendo en cuenta la entidad propietaria y el estado del objeto. Un único componente responde `403` cuando no puede.
- **Denegación por defecto.** Cada endpoint declara su nivel de acceso: público, cualquier sesión o un permiso concreto. Un endpoint sin declaración se rechaza.
- **Excepción acotada.** Las conversaciones de Gaia se controlan por cuenta: solo su titular puede continuarlas o borrarlas.
- **La interfaz no decide.** La API devuelve en sus respuestas qué acciones puede hacer cada persona, y la aplicación web solo las muestra u oculta. Toda operación vuelve a comprobar el permiso.
- **Comprobación automática.** La matriz de roles es una prueba ejecutable, y otra prueba recorre todos los endpoints registrados para comprobar su declaración y que, sin sesión, solo responden los públicos ([ficha F08](F08-quality-engineering.md)).

## Separación de responsabilidades entre entidades

Cada entidad gestiona sus propios datos y solo comparte con la red lo que publica.

| Ámbito | Regla |
|---|---|
| Recursos en borrador | Solo los ven y gestionan la propia entidad y la administración de la plataforma |
| Recursos publicados | Los ven todas las profesionales; solo los gestiona la entidad propietaria |
| Adjuntos de un recurso | La API solo los lista y entrega a quien puede ver el recurso, y solo permite subirlos o borrarlos a la entidad propietaria y a la administración (ver «Documentos y adjuntos») |
| Equipo de la entidad | Solo lo consultan y gestionan la propia entidad y la administración |
| Ficha de la entidad | La ven todas las profesionales; la editan su coordinadora y la administración |
| Alta de entidades | Reservada a la administración de la plataforma |
| Gaia | Consulta solo recursos publicados |

El aislamiento se aplica en la capa de aplicación, con pruebas automáticas entre dos entidades.

### Documentos y adjuntos

El acceso a los ficheros adjuntos tiene dos partes que conviene distinguir:

| Ámbito | Qué ocurre |
|---|---|
| **Autorización en ConnectaDona** | Las operaciones de la API sobre adjuntos aplican las políticas de acceso: listar, abrir y descargar requieren poder ver el recurso (cualquier profesional si está publicado; solo su entidad y la administración si es un borrador), y subir o borrar requieren ser la entidad propietaria o la administración |
| **Acceso al fichero en el proveedor** | El fichero se guarda en el servicio de almacenamiento (Cloudinary) como recurso público. Tras autorizar la petición, la API redirige a su URL de entrega, que también figura en la respuesta del listado de adjuntos. Esa URL es difícil de adivinar, pero no caduca ni exige autenticación: quien la conozca puede descargar el fichero mientras exista, aunque el recurso se retire |

Por tanto, la autorización de ConnectaDona controla quién obtiene la dirección de un fichero, no el acceso posterior a esa dirección. Los adjuntos no deben contener información que requiera un control de acceso más estricto. Los logos de las entidades son públicos por diseño.

## Auditoría

La plataforma registra quién cambia qué y cuándo, en tablas que no se pueden modificar.

- **Historial de cambios** (`audit.change_log`): *triggers* de la base de datos registran cada alta, cambio o borrado de las tablas principales, con el valor anterior y el nuevo, el actor y el identificador de la petición.
- **Registro de actividad** (`audit.activity_log`): las acciones de negocio (publicar, retirar, invitar, dar de baja, editar una entidad…).
- **Trazabilidad de peticiones:** cada petición recibe un identificador (`X-Request-Id`) que aparece en la respuesta, en los registros de la API y en la auditoría.
- **Integridad:** las tablas de auditoría son de solo inserción. No registran el hash de la contraseña ni los enlaces de un solo uso.

## Protección de las comunicaciones

Todo el tráfico, entre el navegador y la plataforma y entre la API y los servicios externos, viaja cifrado con HTTPS.

| Tramo | Mecanismo |
|---|---|
| Navegador → aplicación web | CloudFront con redirección obligatoria a HTTPS, certificado de AWS Certificate Manager y TLS 1.2 como mínimo |
| CloudFront → almacenamiento | Bucket S3 privado, con bloqueo de acceso público y cifrado en reposo, legible solo por la distribución de CloudFront (*Origin Access Control*) |
| Navegador → API | HTTPS con certificado gestionado por Lightsail |
| API → servicios externos | HTTPS, mediante los SDK oficiales de cada proveedor |
| CORS | En preproducción y producción, solo los orígenes configurados |

Otros mecanismos de la aplicación:

- **Adjuntos:** tipos permitidos (PDF, JPEG, PNG, DOC y DOCX) comprobados por la firma binaria del contenido, no solo por la extensión; hasta 10 MB por fichero y 5 por recurso.
- **Creación asistida desde una URL:** solo `http` y `https`, con validación del destino y límites de tiempo y tamaño.
- **Errores:** ante un error inesperado, la API devuelve un mensaje genérico con un código de referencia y registra el detalle solo en el servidor.
- **Secretos:** las claves y credenciales de servicio no forman parte del código.
- **Entornos separados:** desarrollo, pruebas, preproducción y producción tienen su propia configuración, su propio servicio y su propia base de datos. La documentación interactiva de la API (Swagger UI) está cerrada en producción.

## Tratamiento de datos personales

La plataforma trata datos personales de tres grupos de personas: las profesionales que la usan, las personas de contacto de entidades y recursos y, de forma indirecta, las personas atendidas que una profesional pueda describir al conversar con Gaia. La figura muestra dónde se guardan y qué servicios los reciben; la tabla, cuánto tiempo se conservan.

<!-- diagrama: mapa-datos-personales -->
```mermaid
%% ConnectaDona — Dónde están los datos personales y qué servicios los reciben
flowchart LR
  subgraph PERS["Datos personales"]
    direction TB
    P1["Profesionales<br/>email · nombre · rol"]
    P2["Contactos de entidades y recursos<br/>nombre · email · teléfono"]
    P4["Mensajes a Gaia<br/>pueden describir a personas atendidas"]
    P3["Ficheros adjuntos<br/>según su contenido"]
  end
  subgraph DEST["Dónde se guardan o procesan"]
    direction TB
    DB[("PostgreSQL · AWS eu-west-1")]
    RS["Resend · correo"]
    OAI["OpenAI · IA"]
    CLD["Cloudinary · ficheros"]
  end
  P1 --> DB
  P1 -->|"invitaciones y recuperación"| RS
  P2 --> DB
  P2 -.->|"solo si figura en la descripción"| OAI
  P4 --> DB
  P4 -->|"conversación"| OAI
  P3 --> CLD
  NAV["Mapas, tipografías y ficheros<br/>CartoCiudad · IGN · CARTO · Google Fonts · Cloudinary<br/>reciben IP y navegador"]
```

*Figura 3. Datos personales: dónde se guardan y qué servicios los reciben ([SVG](../assets/diagrams/mapa-datos-personales.svg)).*

| Datos | Titulares | Conservación en la versión de referencia |
|---|---|---|
| Email, nombre, rol y hash de la contraseña | Profesionales | Hasta la baja de la cuenta (borrado físico) |
| Contacto de entidades y recursos | Personas o servicios de contacto | Mientras exista la entidad o el recurso |
| Ficheros adjuntos | Según su contenido | Hasta su borrado |
| Mensajes a Gaia | Profesionales y, según el texto, personas atendidas | 30 días desde el último mensaje (configurable). Se borran antes si la profesional cierra sesión, empieza un caso nuevo o se da de baja su cuenta |
| Historial de auditoría | Profesionales y personas de contacto | Configurable; por defecto, sin límite |
| Texto, URL o PDF de la creación asistida | Según su contenido | No se guardan en el servidor |

- La plataforma no gestiona personas atendidas, casos ni expedientes, y las ubicaciones son de servicios, no de personas.
- Los mensajes a Gaia son texto libre y se tratan como **potencialmente sensibles**, porque una profesional puede describir la situación de una persona atendida.
- La aplicación, la API y la base de datos se alojan en AWS, región `eu-west-1` (Irlanda).
- La aplicación web no incluye herramientas de analítica ni otros SDK de terceros. Los servicios de mapas, tipografías y ficheros a los que accede el navegador reciben la dirección IP y el agente de usuario.

### Proveedores que reciben datos

Algunos servicios externos reciben datos para prestar su función.

| Proveedor | Finalidad | Datos |
|---|---|---|
| OpenAI | Modelos de lenguaje y *embeddings* | Contenido de los recursos publicados, consultas de búsqueda, mensajes a Gaia y contenido aportado en la creación asistida |
| Cloudinary | Adjuntos y logos | Ficheros adjuntos y logos (públicos); al descargarlos desde el navegador, IP y agente de usuario |
| Resend | Correo transaccional | Email y nombre de la destinataria, y contenido del mensaje |
| CartoCiudad e IGN · CARTO | Geocodificación y capas de mapa | Dirección consultada (CartoCiudad), IP y agente de usuario |
| Google Fonts | Tipografías | IP y agente de usuario |

## Interacción con proveedores externos de inteligencia artificial

Las funciones de IA envían contenido a un proveedor externo (OpenAI). Estas son las reglas que lo acotan.

- **Todas las llamadas pasan por la API.** El navegador no se comunica con el proveedor de IA ni conoce sus credenciales.
- **Minimización en la indexación.** Los campos de contacto del recurso no se envían al proveedor. Sí se envía lo que figure en la descripción libre.
- **Revisión humana.** Las propuestas de ficha generadas por IA no se guardan sin la revisión de la profesional.
- **Acceso de Gaia.** Sus herramientas son de solo lectura y solo consultan recursos publicados, sin datos de contacto.
- **Información potencialmente sensible en Gaia.** Los mensajes se envían al proveedor tal como los escribe la profesional, sin un proceso automático de minimización, y el marco de protección de datos de Gaia está en elaboración. Por eso las conversaciones se tratan como datos potencialmente sensibles y no se consideran datos de intercambio.

## Consideraciones para una integración

Estos aspectos de seguridad y privacidad condicionan cualquier integración con otro sistema.

| Aspecto | Situación en la versión de referencia |
|---|---|
| Identidad de los sistemas | No existen credenciales de servicio. Las credenciales personales no son un mecanismo adecuado de integración ([ficha F05](F05-api-contratos.md#alcance-para-una-integración)) |
| Alcance de los datos | El catálogo publicado no contiene datos de personas atendidas; los contactos de recursos sí son datos personales |
| Aislamiento | Las políticas de acceso permiten definir un nuevo tipo de actor con permisos acotados, en el mismo punto de decisión |
| Trazabilidad | La auditoría registra actor e identificador de petición, lo que permite distinguir los cambios hechos por una integración |
| Cuotas | Los límites de uso de cada sistema se acordarían como parte de la integración |
| Datos de Gaia | No se recomiendan como dato de intercambio mientras no esté cerrado su marco de protección de datos |

