# F01 · Visión del producto

## Qué es ConnectaDona

ConnectaDona es una plataforma especializada en la **gestión y el descubrimiento de recursos sociales**. Una red de entidades sociales describe en ella sus formaciones, servicios de orientación y otros recursos con una estructura común, y los publica en un **catálogo compartido**. Las profesionales de todas las entidades lo consultan para encontrar el recurso adecuado para cada persona que acompañan.

La plataforma responde a una pregunta del trabajo diario: *¿qué recurso, de cualquier entidad de la red, encaja con la situación de esta persona?*

Su objeto es el conocimiento sobre los recursos. ConnectaDona no gestiona personas atendidas, casos ni expedientes.

## Qué necesidades aborda

La plataforma responde a necesidades concretas del trabajo diario de las profesionales que orientan a personas hacia recursos sociales.

| Necesidad | Cómo la aborda ConnectaDona |
|---|---|
| La información sobre recursos está dispersa entre entidades, webs y documentos | Un catálogo común, con fichas de estructura homogénea: qué ofrece el recurso, a quién se dirige, requisitos, documentación, fechas de inscripción, ubicación y contacto |
| Describir bien un recurso lleva tiempo | La plataforma propone una ficha a partir de un texto, una página web o un PDF, y la profesional la revisa antes de guardarla |
| Encontrar un recurso exige conocer de antemano las palabras exactas o la oferta de cada entidad | Búsqueda en lenguaje natural, que ordena los recursos por afinidad de significado y se acota con filtros y con un área del mapa |
| La información caduca | Cada recurso tiene fechas de inscripción, y al vencer la fecha límite deja de mostrarse en el buscador |
| Orientar un caso complejo requiere ordenar la situación antes de buscar | Gaia, un asistente conversacional que ayuda a ordenar el caso y propone recursos del catálogo publicado |

## A quién se dirige

La plataforma está pensada para las profesionales de las entidades de la red y para quien la administra.

| Perfil | Qué hace en la plataforma |
|---|---|
| **Técnica** de una entidad | Mantiene el catálogo de su entidad, busca recursos en el catálogo compartido y consulta a Gaia |
| **Coordinadora** de una entidad | Lo mismo que una técnica, y además gestiona la ficha de su entidad y su equipo de profesionales |
| **Administración de la plataforma** | Da de alta las entidades y sus coordinadoras, y puede actuar sobre cualquier entidad |

Cada profesional pertenece a una entidad. La interfaz está en catalán.

## Un caso de uso de principio a fin

*Escenario ficticio.* La Associació Exemple pone en marcha un programa de formación digital para mujeres en situación de desempleo, y lo tiene descrito en un folleto en PDF. Una técnica de la Fundació Exemple, otra entidad de la red, acompaña a una mujer que busca trabajo y necesita mejorar sus competencias digitales.

<!-- diagrama: caso-uso -->
```mermaid
---
title: "Caso de uso: de un PDF a la orientación de una persona"
---
flowchart TB
  classDef a fill:#f6eff6,stroke:#6b2a6a,stroke-width:2px,color:#2e2230
  classDef ia fill:#e8f4f2,stroke:#0f766e,color:#12302d
  classDef b fill:#fff8e6,stroke:#c9a227,color:#2e2230

  subgraph EA["Entidad A · técnica"]
    direction LR
    S1["<b>1 · Aporta el PDF</b><br/>del programa de formación"]:::a
    S3["<b>3 · Revisa y completa</b><br/>ubicación, fechas y contacto<br/>y guarda el borrador"]:::a
    S4["<b>4 · Publica</b><br/>el recurso en el catálogo compartido"]:::a
  end

  subgraph CD["ConnectaDona"]
    direction LR
    S2["<b>2 · La IA propone una ficha</b><br/>título, descripción, tipo, modalidad,<br/>requisitos y documentación"]:::ia
    IDX["<b>Indexación automática</b><br/>clasificación y vector<br/>para la búsqueda"]:::ia
  end

  subgraph EB["Entidad B · técnica"]
    direction LR
    S5["<b>5 · Busca</b> en lenguaje natural<br/>«dona en atur que vol millorar<br/>les competències digitals»<br/>+ filtros y mapa"]:::b
    S6["<b>6 · Consulta la ficha</b><br/>requisitos, documentación, plazos,<br/>ubicación y contacto"]:::b
  end

  S1 --> S2 --> S3 --> S4 --> IDX --> S5 --> S6
```

*Figura 1. Recorrido del caso de uso: de un PDF a la orientación de una persona ([SVG](../assets/diagrams/caso-uso.svg)).*

1. **Incorporación.** La técnica de la Associació Exemple elige *Crear amb IA* y aporta el PDF del programa.
2. **Propuesta.** La plataforma extrae el texto del PDF y la inteligencia artificial propone una ficha estructurada: título, descripción organizada por secciones (*Què és*, *Què ofereix*, *A qui s'adreça*, *Com accedir-hi*), tipo (formación), modalidad, requisitos y documentación necesaria. La propuesta todavía no se ha guardado.
3. **Revisión.** La técnica revisa y corrige la propuesta, y añade lo que la IA no debe inventar: la dirección del centro (que sitúa en el mapa), las fechas de inscripción y el contacto. Un indicador de calidad le señala qué conviene completar y la interfaz no permite publicar mientras falten datos esenciales. Al guardar, el recurso queda como **borrador**, visible solo para su entidad.
4. **Publicación.** La técnica publica el recurso. Desde ese momento lo ven todas las entidades de la red, y la plataforma lo clasifica y lo indexa automáticamente para la búsqueda.
5. **Búsqueda.** La técnica de la Fundació Exemple describe la situación en el buscador con sus propias palabras («dona en atur que vol millorar les competències digitals») y acota por ciudad o por un área del mapa. El programa aparece entre los resultados más afines, con el logo y el nombre de la entidad que lo ofrece. También podría haber descrito el caso a Gaia, que propone recursos del mismo catálogo.
6. **Consulta.** Abre la ficha y comprueba las condiciones de acceso: requisitos, documentación necesaria, plazo de inscripción, modalidad, ubicación y contacto del servicio. Puede guardarlo como recurso de interés, compartir el enlace o descargar la ficha en PDF para la persona.

Cuando termina el plazo de inscripción, el programa deja de aparecer en el buscador sin que nadie tenga que retirarlo.

## Qué capacidades ofrece

Las capacidades de la plataforma, vistas desde lo que aportan a la profesional:

| Capacidad | Para la profesional significa… |
|---|---|
| **Gestión del conocimiento y catálogo de recursos** | Describir los recursos de su entidad con una estructura común, prepararlos en borrador y publicarlos cuando están listos |
| **Descubrimiento inteligente de recursos** | Describir una situación con sus propias palabras y obtener los recursos más afines de toda la red, con filtros y mapa |
| **Inteligencia artificial aplicada al tercer sector** | Convertir el folleto o la web de un recurso en una ficha revisable, y conversar con Gaia para orientar un caso |
| **Base para la interoperabilidad** | Un catálogo con datos estructurados e identificadores estables. La API actual es la de la aplicación web; una interfaz para otros sistemas está por definir ([ficha F10](F10-interoperabilidad.md)) |

## Cómo contribuye al trabajo de las entidades

Además de facilitar la búsqueda, la plataforma cambia la forma en que las entidades comparten y mantienen su información.

- **Visibilidad.** Cada recurso publicado muestra el nombre y el logo de la entidad que lo ofrece y enlaza con su ficha, de modo que la oferta de cada entidad llega a las profesionales de toda la red.
- **Derivaciones informadas.** La ficha reúne lo necesario para derivar a una persona: requisitos, documentación, plazos, ubicación y contacto.
- **Trabajo compartido.** Un recurso se describe una vez y lo aprovecha toda la red; la creación asistida y la duplicación de fichas reducen el esfuerzo de describirlo.
- **Información vigente.** Los recursos con la inscripción cerrada dejan de aparecer en el buscador y en las búsquedas de Gaia.
- **Criterio profesional.** La plataforma propone y la profesional decide: las fichas propuestas por la IA se revisan siempre antes de guardarlas, y Gaia orienta sin sustituir el criterio de quien acompaña el caso.

![Buscador de recursos con los últimos recursos publicados de la red](../assets/screenshots/buscador.png)

*Figura 2. El buscador de recursos (*Cercador de recursos*): cada tarjeta muestra la entidad que ofrece el recurso, su tipo, ciudad y modalidad (datos de demostración). La etiqueta* Gratuïta *aparece en todos los recursos porque el coste no se registra.*

## Visión general de la plataforma

ConnectaDona consta de una aplicación web, una API y una base de datos, desplegadas en AWS (región de Irlanda). La inteligencia artificial, el almacenamiento de ficheros, el correo y la cartografía se obtienen de servicios externos especializados. La [ficha F02](F02-capacidades-funcionales.md) describe las capacidades en detalle, y la [ficha F03](F03-arquitectura-software.md), cómo está construida la plataforma.

