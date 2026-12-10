# F09 · Infraestructura y DevOps

## En resumen

ConnectaDona se ejecuta en **AWS, región `eu-west-1` (Irlanda)**, con servicios gestionados dimensionados para su uso actual:

- la aplicación web es un conjunto de ficheros estáticos servidos por una CDN;
- la API es un contenedor Docker;
- la base de datos es un PostgreSQL gestionado.

La infraestructura de producción está declarada con **Terraform**. GitHub Actions prueba cada cambio y despliega automáticamente al crear una versión etiquetada.

## Arquitectura cloud

La plataforma se aloja en AWS y usa servicios gestionados: la aplicación web se sirve desde una CDN, la API se ejecuta en un servicio de contenedores y la base de datos es un PostgreSQL gestionado.

<!-- diagrama: arquitectura-cloud -->
```mermaid
---
title: "Despliegue · Arquitectura cloud de producción (AWS)"
---
flowchart LR
  classDef aws fill:#fff4e5,stroke:#c2410c,color:#2e2230
  classDef cont fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef ext fill:#f4f6f8,stroke:#9aa3ad,color:#2e2230

  U(["Navegador<br/>de la profesional"])

  subgraph AWS["AWS"]
    direction LR
    subgraph GLOBAL["Servicios globales"]
      direction TB
      R53["Route 53<br/>DNS del dominio"]:::aws
      CF["CloudFront<br/>HTTPS · certificado ACM<br/>TLS 1.2 como mínimo"]:::aws
    end
    subgraph REG["Región eu-west-1 (Irlanda)"]
      direction TB
      S3[("S3 privado<br/>ficheros estáticos de la SPA<br/>solo accesible desde CloudFront")]:::aws
      LC["Lightsail Containers<br/>contenedor Docker<br/>Spring Boot · HTTPS"]:::cont
      LDB[("Lightsail PostgreSQL 17<br/>gestionado<br/>pgvector · PostGIS")]:::cont
      LC -->|"JDBC"| LDB
    end
    CF -->|"Origin Access Control"| S3
  end

  subgraph EXT["Servicios externos usados por la API"]
    direction TB
    OAI["OpenAI<br/>lenguaje y embeddings"]:::ext
    CLD["Cloudinary<br/>adjuntos y logos"]:::ext
    RS["Resend<br/>correo"]:::ext
  end
  MAP["CartoCiudad · IGN · CARTO<br/>geocodificación y mapas"]:::ext

  U -->|"resolución DNS"| R53
  U -->|"HTTPS"| CF
  U -->|"HTTPS · REST + SSE"| LC
  U -.->|"HTTPS"| MAP
  U -.->|"descarga de logos y adjuntos"| CLD
  LC -->|"HTTPS"| EXT
```

*Figura 1. Arquitectura cloud del entorno de producción ([SVG](../assets/diagrams/arquitectura-cloud.svg)).*

### Servicios AWS

Cada servicio de AWS cumple una función concreta:

| Servicio | Función |
|---|---|
| Route 53 | Registros DNS del dominio de la aplicación web y de la API |
| AWS Certificate Manager | Certificado TLS de la aplicación web |
| CloudFront | Entrega de la aplicación con HTTPS y caché; redirección de las rutas de la SPA |
| S3 | Ficheros estáticos de la aplicación web, en un bucket privado; un bucket aparte guarda el estado de Terraform |
| Lightsail Containers | Servicio de contenedores de la API, con certificado TLS propio para su dominio |
| Lightsail PostgreSQL | Base de datos gestionada PostgreSQL 17 |

### Contenedores

La API se distribuye como una imagen de contenedor, igual en todos los entornos desplegados.

- La API se empaqueta en una **imagen Docker de varias etapas**: construcción con Maven y ejecución sobre `eclipse-temurin:21-jre`.
- En preproducción, las imágenes se publican en **GitHub Container Registry** con la etiqueta de versión y se despliegan en Lightsail Containers.
- La comprobación de salud es `/actuator/health`, de Spring Boot Actuator.

### Base de datos gestionada

La base de datos la gestiona AWS, que se ocupa del servidor, las copias y el mantenimiento.

- **Lightsail PostgreSQL 17**. Las extensiones pgvector y PostGIS las crean las migraciones.
- El servicio tiene configuradas una ventana diaria de copia de seguridad y una ventana semanal de mantenimiento.
- El esquema lo crean y actualizan las migraciones Flyway al arrancar la API ([ficha F04](F04-arquitectura-datos.md)).

### Almacenamiento y CDN

Los ficheros se guardan en almacenamientos distintos según su naturaleza:

| Contenido | Dónde |
|---|---|
| Aplicación web | S3 privado, con bloqueo de acceso público, versionado y cifrado en reposo; solo lo lee CloudFront mediante *Origin Access Control* |
| Adjuntos de los recursos y logos de las entidades | Cloudinary, separado por entorno |
| Estado de Terraform | S3 con versionado, cifrado y bloqueo de escritura concurrente |

## Infraestructura como código

La infraestructura de producción está descrita en código con Terraform, de modo que se puede revisar, versionar y reproducir.

| Aspecto | Descripción |
|---|---|
| Herramienta | Terraform 1.15.6 y proveedor AWS 6.33.0, con versiones fijadas |
| Repositorio | `infrastructure`, con un módulo de arranque (estado remoto) y el entorno `prod` |
| Recursos declarados | Distribución de CloudFront y *Origin Access Control*, bucket S3 de la aplicación, certificados, registros DNS, servicio de contenedores y base de datos de Lightsail |
| Estado | Remoto en S3, versionado, cifrado y con bloqueo |
| Validación en CI | `terraform fmt -check`, `terraform init` sin estado remoto y `terraform validate` en cada cambio |
| Aplicación de cambios | Manual, a cargo del equipo; no hay un flujo automatizado de `plan` y `apply` |

## Entornos

La plataforma pasa por cuatro entornos, desde el equipo de desarrollo hasta producción, cada uno con su configuración y su base de datos.

<!-- diagrama: entornos -->
```mermaid
---
title: "Despliegue · Entornos: local, integración continua, preproducción y producción"
---
%% ConnectaDona — vista de despliegue (entornos)
flowchart LR
    subgraph LOCAL["Local · perfil dev"]
        direction TB
        l1["Aplicación web<br/>servidor Vite"]
        l2["API<br/>Spring Boot local"]
        l3[("Base de datos<br/>PostgreSQL 17 · pgvector · PostGIS<br/>Docker Compose")]
        l1 --> l2 --> l3
    end

    subgraph CI["Integración continua · GitHub Actions · perfil test"]
        direction TB
        c1["Pruebas de la API<br/>Testcontainers"]
        c2["Pruebas de la aplicación web<br/>Vitest · Playwright"]
    end

    subgraph STAGE["Preproducción · perfil stage · AWS"]
        direction TB
        s1["Aplicación web<br/>S3 + CloudFront"]
        s2["API<br/>Lightsail Containers"]
        s3[("Base de datos<br/>PostgreSQL · pgvector · PostGIS")]
        s1 --> s2 --> s3
    end

    subgraph PROD["Producción · perfil prod · AWS eu-west-1"]
        direction TB
        p1["Aplicación web<br/>S3 privado + CloudFront<br/>dominio de la aplicación"]
        p2["API<br/>Lightsail Containers<br/>dominio de la API"]
        p3[("Base de datos<br/>Lightsail PostgreSQL 17<br/>pgvector · PostGIS")]
        p1 --> p2 --> p3
    end

    LOCAL -- "push / pull request" --> CI
    CI -- "merge en dev + etiqueta stage-v*" --> STAGE
    STAGE -. "merge en main<br/>despliegue controlado manualmente" .-> PROD
```

*Figura 2. Entornos de desarrollo local, integración continua, preproducción y producción ([SVG](../assets/diagrams/entornos.svg)).*

| Aspecto | Desarrollo local | Integración continua | Preproducción | Producción |
|---|---|---|---|---|
| Finalidad | Desarrollo | Pruebas automáticas en cada cambio | Validación antes de producción | Servicio a las entidades |
| Perfil Spring | `dev` | `test` | `stage` | `prod` |
| Aplicación web | Servidor de desarrollo Vite | — | S3 + CloudFront | S3 privado + CloudFront |
| API | Spring Boot local | Aplicación levantada por las pruebas | Lightsail Containers | Lightsail Containers |
| Base de datos | PostgreSQL 17 en Docker Compose | PostgreSQL 17 en Testcontainers | PostgreSQL con pgvector y PostGIS | Lightsail PostgreSQL 17 |
| Servicios externos | Opcionales | Simulados | OpenAI, Cloudinary y Resend | OpenAI, Cloudinary y Resend |
| Datos de ejemplo | Opcionales | Datos de prueba propios | Desactivados por defecto | Nunca |
| Despliegue | Manual en el equipo de desarrollo | Automático en cada cambio | Automático por etiqueta | Manual, controlado por el equipo |

## Integración continua

Cada cambio en el código se prueba automáticamente, y las versiones etiquetadas se despliegan solas.

<!-- diagrama: pipeline -->
```mermaid
---
title: "Integración continua y despliegue a preproducción"
---
flowchart TB
  classDef auto fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef man fill:#fff8e6,stroke:#c9a227,color:#2e2230

  PR(["Push o pull request"])

  subgraph CI["Integración continua · GitHub Actions · automática"]
    direction LR
    CB["<b>API</b><br/>JDK 21 · imagen PostgreSQL de pruebas<br/>./mvnw test · docker build"]:::auto
    CF["<b>Aplicación web</b><br/>Node 22 · pnpm 9<br/>lint con línea base · Vitest con cobertura<br/>Playwright CT · E2E en 3 navegadores"]:::auto
    CT["<b>Infraestructura</b><br/>terraform fmt -check · init · validate"]:::auto
    CB ~~~ CF ~~~ CT
  end

  TAG(["Etiqueta stage-v* sobre dev<br/>la crea el equipo"]):::man

  subgraph ST["Despliegue a preproducción · GitHub Actions · automático"]
    direction LR
    SB["<b>API</b><br/>comprueba que el commit está en dev<br/>imagen → GHCR → Lightsail Containers<br/>espera el servicio · /actuator/health"]:::auto
    SF["<b>Aplicación web</b><br/>pnpm build con la URL de la API<br/>sincroniza S3 · invalida CloudFront<br/>comprueba la URL"]:::auto
    SB ~~~ SF
  end

  PR --> CI
  TAG --> ST
  CI -. "el equipo revisa el resultado<br/>antes de crear la etiqueta" .-> TAG
```

*Figura 3. Integración continua en cada cambio y despliegue a preproducción por etiqueta ([SVG](../assets/diagrams/pipeline.svg)).*

| Repositorio | Disparador | Pasos |
|---|---|---|
| API | *Push* y *pull request* a las ramas principales | JDK 21 → imagen PostgreSQL de pruebas → `./mvnw test` → construcción de la imagen Docker, sin publicarla |
| Aplicación web | *Push* y *pull request* a las ramas principales | Node 22 y pnpm 9 → instalación con *lockfile* congelado → lint sin errores nuevos → Vitest con cobertura mínima → Playwright (componentes y E2E en 3 navegadores) |
| Infraestructura | *Push* y *pull request* a `main` | `terraform fmt -check` → `terraform init` → `terraform validate` |

El detalle de las pruebas y de los controles de calidad está en la [ficha F08](F08-quality-engineering.md#integración-de-las-pruebas-con-la-ci).

## Construcción y despliegue

El despliegue combina pasos automatizados y pasos que controla el equipo.

<!-- diagrama: despliegue -->
```mermaid
---
title: "Proceso de despliegue: preproducción automatizada y producción controlada por el equipo"
---
flowchart LR
  classDef auto fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef man fill:#fff8e6,stroke:#c9a227,color:#2e2230

  DEV["Rama dev<br/>cambios integrados<br/>con pull request"]:::man
  T["Etiqueta de versión<br/>stage-vX.Y.Z (API)<br/>stage-vN (aplicación web)"]:::man
  WF["Workflow de despliegue<br/>a preproducción"]:::auto
  STG["Preproducción<br/>validación"]:::man
  MAIN["Rama main"]:::man
  PRE["Copia de seguridad de la base de datos<br/>y comprobación previa de esquema<br/>de solo lectura"]:::man
  PROD["Despliegue a producción<br/>infraestructura declarada en Terraform"]:::man
  MIG["Migraciones Flyway<br/>al arrancar la API"]:::auto

  DEV --> T --> WF --> STG --> MAIN --> PRE --> PROD --> MIG

  subgraph LEY["Leyenda"]
    direction LR
    K1["automatizado"]:::auto
    K2["manual, a cargo del equipo"]:::man
  end
```

*Figura 4. Proceso de despliegue: pasos automatizados y pasos manuales ([SVG](../assets/diagrams/despliegue.svg)).*

**Preproducción (automatizado).** El equipo publica una etiqueta de versión sobre la rama de desarrollo (`stage-vX.Y.Z` para la API, `stage-vN` para la aplicación web), y GitHub Actions despliega:

- **API:** comprueba que el commit etiquetado pertenece a la rama de desarrollo, construye la imagen y la publica en GitHub Container Registry. Después la despliega en Lightsail Containers con el perfil `stage` y la configuración del entorno, espera a que el servicio esté activo y comprueba `/actuator/health`.
- **Aplicación web:** construye la aplicación (incluida la comprobación de tipos) con la URL de la API de preproducción, sincroniza los ficheros con S3, invalida la caché de CloudFront y comprueba que la URL responde. También se puede lanzar manualmente.

El despliegue a preproducción se inicia al crear la etiqueta de versión, después de que el equipo revise el resultado de la CI.

**Versionado.** Las versiones de preproducción se identifican con etiquetas (`stage-vX.Y.Z` en la API y `stage-vN` en la aplicación web). La versión de referencia corresponde a `stage-v0.2.18` y `stage-v26`.

## Automatización disponible

Resumen de qué procesos están automatizados y cuáles se hacen manualmente:

| Proceso | Automatización |
|---|---|
| Pruebas y construcción en cada cambio | Automática (GitHub Actions) |
| Validación de Terraform | Automática (formato y validación) |
| Despliegue a preproducción | Automático, disparado por una etiqueta que crea el equipo |
| Migraciones de base de datos | Automáticas, al arrancar la API (Flyway) |
| Comprobación de salud tras desplegar en preproducción | Automática |
| Despliegue a producción | Manual |
| Aplicación de cambios de infraestructura | Manual |
| Copia de seguridad antes de migrar y comprobación previa del esquema | Procedimiento manual documentado |
| Datos de ejemplo en desarrollo y preproducción | Opcionales, activados por configuración |

## Operación y observabilidad

La versión de referencia ofrece estos mecanismos para conocer el estado del servicio y seguir lo que ocurre en él:

| Mecanismo | Descripción |
|---|---|
| Salud del servicio | `/actuator/health` (Spring Boot Actuator), usado por el flujo de despliegue a preproducción |
| Trazabilidad de peticiones | Identificador `X-Request-Id` en cada respuesta, en los registros de la API y en la auditoría |
| Errores | Respuesta genérica con un código de referencia; el detalle queda en los registros del servidor |
| Auditoría | Historial de cambios y registro de actividad en la base de datos ([ficha F04](F04-arquitectura-datos.md#auditoría-y-trazabilidad)) |
| Copias de seguridad | Ventana diaria configurada en la base de datos gestionada |

## Evolución operativa y requisitos de integración

La operación de la plataforma está dimensionada para su uso actual, con despliegue a producción controlado por el equipo y observabilidad basada en la comprobación de salud, la trazabilidad de peticiones y los registros. La monitorización automatizada y la recuperación ante incidentes forman parte de su evolución operativa.

La observabilidad es una línea de evolución operativa de la plataforma. Su estado es el siguiente:

| Estado | Capacidades |
|---|---|
| **Implementado** | Comprobación de salud de la API, identificador de petición, registros de la API en el servicio de contenedores, auditoría en la base de datos y ventana diaria de copias de la base de datos gestionada (tabla anterior) |
| **Diseñado, pendiente de implantar** | Plan de observabilidad sobre servicios de AWS, previsto por etapas (primero en preproducción y después en producción): comprobaciones de disponibilidad de la aplicación web y de la API con avisos automáticos; alarmas sobre el uso de recursos del servicio de contenedores y de la base de datos; registros estructurados y centralizados, con alertas ante errores; un indicador de salud que detecte recursos publicados ausentes del índice de búsqueda; y avisos de coste |


