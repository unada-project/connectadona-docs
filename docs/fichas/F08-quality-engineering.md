# F08 · Quality Engineering

## En resumen

La calidad de ConnectaDona se apoya en pruebas automáticas en varios niveles y en su ejecución en la integración continua (CI) con cada cambio:

- **en la API:** desde las reglas de dominio y los casos de uso hasta la aplicación completa, contra un PostgreSQL real en contenedores, con una batería específica de pruebas de autorización;
- **en la aplicación web:** desde componentes y *hooks* hasta el inicio de sesión en tres navegadores.

Esta ficha distingue las **pruebas automatizadas que existen**, las **ejecutadas** para la versión de referencia con su resultado (superadas, fallidas u omitidas), la **cobertura medida** y los **controles que ejecuta la CI**. El número de pruebas describe el alcance de la estrategia; no es por sí mismo una medida de calidad.

<!-- diagrama: estrategia-pruebas -->

```mermaid
---
title: "Estrategia de pruebas y su ejecución en la integración continua"
---
flowchart TB
  classDef ci fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef out fill:#ffffff,stroke:#9aa3ad,stroke-dasharray:6 4,color:#2e2230

  CI(["GitHub Actions<br/>push y pull request"])

  subgraph BE["API · ./mvnw test · en cada cambio"]
    direction LR
    B1["Unitarias y de dominio<br/>JUnit 5 · Mockito<br/>object mothers · Datafaker"]:::ci
    B2["Integración y persistencia<br/>Testcontainers<br/>PostgreSQL 17 + pgvector + PostGIS<br/>migraciones Flyway"]:::ci
    B3["Aceptación de la API<br/>RestAssured sobre la aplicación completa<br/>incluida la auditoría"]:::ci
    B4["Autorización<br/>matriz de permisos ejecutable<br/>pruebas entre dos entidades<br/>declaración de acceso de cada endpoint"]:::ci
    B5["Contrato · JSON Schema<br/>IA y búsqueda con modelos simulados"]:::ci
  end

  subgraph FE["Aplicación web · en cada cambio"]
    direction LR
    F1["Unitarias y de componentes<br/>Vitest · Testing Library<br/>cobertura mínima exigida"]:::ci
    F2["Componentes en navegador<br/>Playwright Component Testing"]:::ci
    F3["E2E de inicio de sesión<br/>Playwright · Chromium, Firefox, WebKit"]:::ci
    F4["Lint con línea base"]:::ci
  end

  subgraph EXT["Fuera de la integración continua"]
    direction LR
    X1["Repositorio QA<br/>E2E funcionales por rol<br/>sobre el sistema completo"]:::out
    X2["Evaluación de la búsqueda<br/>baterías de consultas<br/>ejecución manual"]:::out
    X3["Catálogo visual<br/>Storybook"]:::out
  end

  CI --> BE
  CI --> FE
  BE ~~~ EXT
```

*Figura 1. Tipos de prueba en la API y en la aplicación web, y su ejecución en la integración continua ([SVG](../assets/diagrams/estrategia-pruebas.svg)).*

## Estrategia de testing

La estrategia combina pruebas rápidas y aisladas de la lógica de negocio con pruebas más completas que ejercen la aplicación entera contra una base de datos real. Se apoya en unos pocos principios, aplicados por igual en la API y en la aplicación web.

| Principio                                | Cómo se aplica                                                                                                                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Probar el dominio sin infraestructura    | Las reglas y los casos de uso se prueban con dobles de los puertos de salida, gracias a la arquitectura hexagonal                                                           |
| Probar la persistencia con el motor real | Las pruebas de integración usan PostgreSQL 17 con pgvector y PostGIS en contenedores, con el esquema creado por las mismas migraciones Flyway que aplica la API al arrancar |
| Probar la API como la usa un cliente     | Las pruebas de aceptación levantan la aplicación completa y la llaman por HTTP                                                                                              |
| Hacer ejecutable la matriz de permisos   | La matriz documentada de roles es una prueba: si el comportamiento se aparta de ella, la prueba falla                                                                       |
| No depender de servicios externos        | La IA, el correo y el almacenamiento de ficheros se simulan; durante las pruebas no se llama a ningún proveedor                                                             |
| Datos de prueba legibles                 | Constructores de datos comunes, en la API y en la aplicación web, con la forma y los permisos que devuelve la API                                                           |

## Tipos de prueba

Cada nivel de prueba cubre una parte del sistema, desde una regla de negocio aislada hasta un recorrido completo en el navegador.

### API

En la API, las pruebas van desde las reglas del dominio hasta las operaciones REST completas, e incluyen una batería específica que comprueba los permisos.

| Tipo                       | Herramientas                                                                                                   | Qué cubre                                                                                                                                         |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Unitarias**              | JUnit 5, Mockito                                                                                               | Servicios, validaciones y utilidades                                                                                                              |
| **De dominio**             | JUnit 5, *object mothers* (constructores de objetos de prueba)                                                 | Reglas de los agregados (recurso, cuenta, entidad) y casos de uso, con dobles de los puertos                                                      |
| **De integración**         | Spring Boot Test, Testcontainers                                                                               | Componentes de la aplicación con su configuración real                                                                                            |
| **De persistencia**        | `@DataJpaTest`, Testcontainers con PostgreSQL 17, pgvector y PostGIS                                           | Migraciones, restricciones de la base de datos, consultas SQL de lectura, consultas espaciales y vectoriales                                      |
| **De aceptación y de API** | RestAssured sobre la aplicación completa, en un puerto aleatorio con el perfil `test`                          | Endpoints REST de extremo a extremo con base de datos real, incluida la auditoría (actor, identificador de petición y solo inserción)             |
| **De autorización**        | Matriz de permisos ejecutable; pruebas entre dos entidades; prueba que recorre todos los endpoints registrados | Coincidencia de las políticas con la matriz (rol × acción × objeto propio o ajeno × estado), aislamiento entre entidades y denegación por defecto |
| **De contrato**            | JSON Schema                                                                                                    | Forma de la respuesta del detalle de una entidad                                                                                                  |
| **De IA y búsqueda**       | *Embeddings* y modelo de lenguaje simulados                                                                    | Flujos de búsqueda semántica y de IA sin depender del proveedor                                                                                   |

### Aplicación web

En la aplicación web, las pruebas cubren los componentes, la interacción en un navegador real y el inicio de sesión de extremo a extremo.

| Tipo                           | Herramientas                                  | Qué cubre                                                                                                                                            |
| ------------------------------ | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Unitarias y de componentes** | Vitest, Testing Library, jsdom                | Componentes, *hooks*, servicios y estado. Las pantallas se montan con una sesión real, rutas y React Query, sin simular los *hooks* de la aplicación |
| **Componentes en navegador**   | Playwright Component Testing                  | Que los estados de carga ocupan lo mismo que el contenido cargado, para que la pantalla no salte                                                     |
| **End-to-end**                 | Playwright en Chromium, Firefox y WebKit      | Pantalla de inicio de sesión                                                                                                                         |
| **Catálogo visual**            | Storybook                                     | 84 ficheros de *stories* de los componentes compartidos                                                                                              |
| **Calidad de código**          | TypeScript en modo `strict`, ESLint, Prettier | Tipado y estilo                                                                                                                                      |

### Repositorio QA

El repositorio `qa` es un proyecto independiente de pruebas funcionales de extremo a extremo con Playwright. Levanta el sistema completo (base de datos, API y aplicación web) con datos sembrados y recorre flujos por rol: acceso, administración, coordinadora y técnica. Incluye un catálogo de casos y un monitor en vivo de la ejecución.

## Servicios de prueba y datos sintéticos

Las pruebas se ejecutan en un entorno controlado, sin depender de servicios externos ni de datos reales.

- **Base de datos real en contenedores.** Testcontainers levanta en cada ejecución un PostgreSQL 17 efímero con pgvector y PostGIS, construido a partir del propio repositorio, y el esquema se crea con las migraciones Flyway.
- **Servicios externos simulados.** La IA, el correo y el almacenamiento de ficheros usan dobles o adaptadores de prueba; las ejecuciones no llaman a ningún proveedor.
- **Datos sintéticos.** Constructores de datos comunes (*object mothers* y generación con Datafaker en la API; constructores con la forma y los permisos de la API en la aplicación web) preparan los datos de cada prueba sin usar datos reales.
- **Calidad de la búsqueda.** Baterías de hasta 100 consultas en catalán y castellano, con métricas de relevancia, que se ejecutan manualmente.

## Resultados de la versión de referencia

Ejecuciones de la integración continua del 2026-12-07 sobre los commits de la versión de referencia:

| Ejecución                                          | Commit    | Resultado global |
| -------------------------------------------------- | --------- | ---------------- |
| CI de la API| `b29c3c0` | Correcta         |
| CI de la aplicación web| `ce06537` | Correcta         |

| Componente     | Suite                                                                                       | Existentes | Superadas | Fallidas | Omitidas |
| -------------- | ------------------------------------------------------------------------------------------- | ---------- | --------- | -------- | -------- |
| API            | Unitarias, de integración, de persistencia, de aceptación y de autorización (`./mvnw test`) | 798        | 791       | 0        | 7        |
| Aplicación web | Unitarias y de componentes (Vitest), 161 ficheros                                           | 1.133      | 1.133     | 0        | 0        |
| Aplicación web | Componentes en navegador (Playwright CT)                                                    | 3          | 3         | 0        | 0        |
| Aplicación web | End-to-end de inicio de sesión (Playwright, 3 navegadores)                                  | 18         | 17        | 0        | 1        |

| Medida                                          | Resultado  | Umbral exigido por la CI |
| ----------------------------------------------- | ---------- | ------------------------ |
| Cobertura de la aplicación web (v8): sentencias | 70,3 %     | 68 %                     |
| Líneas                                          | 71,3 %     | 69 %                     |
| Funciones                                       | 64,8 %     | 63 %                     |
| Ramas                                           | 64,2 %     | 62 %                     |
| Cobertura de la API                             | No se mide | —                        |
| Construcción de la imagen Docker de la API      | Correcta   | —                        |

Las pruebas omitidas en la API son las que necesitan el servicio real de OpenAI, los evaluadores de calidad de la búsqueda, que se lanzan a mano, y casos de búsqueda semántica marcados como pendientes. La omitida en E2E es una prueba de orden de tabulación que no aplica en WebKit.

## Integración de las pruebas con la CI

La integración continua ejecuta automáticamente estos controles en cada cambio del código, en los tres repositorios principales.

| Control                   | API                                             | Aplicación web                                                                                   | Infraestructura                               |
| ------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| Disparador                | *Push* y *pull request* a las ramas principales | *Push* y *pull request* a las ramas principales                                                  | *Push* y *pull request* a `main`              |
| Pruebas automáticas       | Todas las suites (`./mvnw test`)                | Vitest con cobertura y Playwright (componentes y E2E)                                            | —                                             |
| Umbral de cobertura       | No se mide                                      | La CI falla por debajo de 68 % (sentencias), 69 % (líneas), 63 % (funciones) y 62 % (ramas)      | —                                             |
| Análisis estático         | —                                               | ESLint con línea base: la CI falla ante errores nuevos                                           | `terraform fmt -check` y `terraform validate` |
| Construcción              | Imagen Docker                                   | Compilación y comprobación de tipos en el despliegue a preproducción, no en la CI de cada cambio | —                                             |
| Versiones de herramientas | JDK 21                                          | Node 22 y pnpm 9, fijados en el repositorio                                                      | —                                             |

Fuera de la CI quedan el formato del código (Prettier), el repositorio QA, las evaluaciones de calidad de la búsqueda y Storybook.

