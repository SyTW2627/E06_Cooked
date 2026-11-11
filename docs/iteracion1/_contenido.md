# Introducción y objetivos de la iteración

Cooked es una aplicación web orientada a personas que viven solas o en familia, estudiantes y profesionales con poco tiempo, aficionados a la cocina y personas interesadas en la composición de lo que comen. El proyecto se desarrolla en equipo utilizando Angular en el frontend, Node.js con Express en el backend y PostgreSQL para la persistencia de los datos.

Esta primera iteración tiene como objetivo implementar un modelo de datos básico a partir del anteproyecto e integrarlo con las primeras funcionalidades de la aplicación, dando continuidad al trabajo de la iteración anterior.

| Dato | Información |
|---|---|
| Equipo e integrantes | Equipo 6: Gonzalo Barroso González, Ismael Acosta Febles y Joel Francisco Escobar Socas |
| Periodo documentado | Del 30 de octubre al 6 de noviembre de 2026 |
| Sprint actual | [Sprint-1] |
| Sprint anterior analizado | [Sprint-0] |
| Repositorio | <https://github.com/SyTW2627/E06_Cooked> |

Los `**objetivos**` de esta iteración son:
- Implementar y utilizar los modelos de datos de la aplicación.
- Avanzar en las funcionalidades seleccionadas por el equipo y verificar su funcionamiento.
- También se documenta la planificación del sprint actual y se analiza el rendimiento en comparación con el anterior.

# Análisis, diseño y planificación

## Funcionalidades seleccionadas y objetivo del sprint

Para llevar a cabo el sprint todos nos hemos reunido y hemos definido el alcance y la meta que buscabamos con esta iteracion el **objetivo** fue:

- Consultar el catálogo de Cooked, buscar recetas por nombre, abrir su ficha con ingredientes, pasos, etc  y crear los usuarios y su inicio de sesión

## Organización del equipo y sprint backlog

Antes de repartir el trabajo, identificamos entre todos las principales áreas funcionales de la plataforma y definimos el modelo de datos inicial. A partir de esta base, distribuimos las responsabilidades en tres bloques: recetas y base de datos, usuarios y autenticación, e interfaz.

Una vez teniamos el modelo de la base de datos, para organizarnos decidimos dividir responsabilidades en base a los bloques definidos:

 - `Recetas`: La cual se encargó de su implementación Ismael Acosta Febles además de la especificaciones en la base de datos
 - `Usuarios`: La cual se encargó de su implementación Joel Francisco Escobar Socas además del inicio de sesión de los mismos a través de JWT.
 - `Interfaz`: La cual se encargó de su implementación Gonzalo Barroso González además de definir todas las pantallas, su estructura y su navegación.

El periodo documentado corresponde al sprint 1 del informe, denominado Sprint 2 en Jira, ya que el equipo comenzó allí la numeración en 1.

- **Fechas del sprint:** Del 30 de octubre al 6 de noviembre de 2026.
- **Unidad de estimación:** [días de trabajo estimados, considerando una jornada de referencia de 8 horas].

| Tarea de Jira | Trabajo previsto | Responsable | Estimación | Estado al cierre |
|---|---|---|---|---|
| SCRUM-18 | Diseñar el modelo de datos de recetas y usuarios | Ismael | Pendiente de consultar | Finalizado |
| SCRUM-71 | Crear la base de datos de recetas y usuarios | Ismael | Pendiente de consultar | Finalizado |
| SCRUM-77 | Incorporar restricciones CHECK, índices y triggers | Ismael | Pendiente de consultar | Finalizado |
| SCRUM-20 | Implementar la creación de recetas | Ismael | Pendiente de consultar | Finalizado |
| SCRUM-21 | Implementar la edición y eliminación de recetas | Ismael | Pendiente de consultar | Finalizado |
| SCRUM-24 | Implementar la visualización de recetas | Ismael | Pendiente de consultar | Finalizado |
| SCRUM-25 | Implementar reseñas y valoraciones de usuarios | Ismael | Pendiente de consultar | Finalizado |
| SCRUM-49 | Implementar la búsqueda y el filtrado de recetas | Ismael | Pendiente de consultar | Finalizado |
| SCRUM-38 | Implementar la barra de navegación y la estructura general | Gonzalo | Pendiente de consultar | Finalizado |
| SCRUM-73 | Desarrollar la pantalla de registro | Gonzalo | Pendiente de consultar | Finalizado |
| SCRUM-74 | Desarrollar la pantalla de login | Gonzalo | Pendiente de consultar | Finalizado |
| SCRUM-82 | Pantalla de login | Gonzalo | Pendiente de consultar | Finalizado |
| SCRUM-83 | Pantalla de registro | Gonzalo | Pendiente de consultar | Finalizado |
| SCRUM-72 | Diseñar la pantalla de usuario | Joel | Pendiente de consultar | Finalizado |
| SCRUM-8 | Implementar el registro de usuarios | Joel | Pendiente de consultar | Finalizado |
| SCRUM-12 | Implementar el inicio de sesión | Joel | Pendiente de consultar | Finalizado |
| SCRUM-17 | Implementar la autenticación mediante JWT | Joel | Pendiente de consultar | Finalizado |
| SCRUM-35 | Permitir modificar la información personal | Joel | Pendiente de consultar | Finalizado |

<!-- GONZALO AQUI EXPLICA LA DIFERENCIA ENTRE SCRUM 73 Y SCRUM 74. Y LA DIFERENCIA ENTRE SCRUM-82 Y SCRUM-83 -->



# Implementación del modelo de datos

## Modelo utilizado y organización de los datos

El modelo de Cooked organiza la información en torno a los usuarios y las recetas. Cada receta reúne sus datos básicos, su autor, los pasos de preparación, los ingredientes y las categorías. Las reseñas relacionan a los usuarios con las recetas que valoran.

Durante este sprint se implementaron las siguientes relaciones en PostgreSQL:

- **Usuario–Receta (1:N):** un usuario puede ser autor de varias recetas.
- **Receta–Paso (1:N):** cada receta contiene varios pasos de preparación ordenados.
- **Receta–Ingrediente (N:M):** una receta utiliza varios ingredientes y un ingrediente puede aparecer en distintas recetas. La tabla `receta_ingredientes` guarda también la cantidad y la unidad utilizadas.
- **Receta–Categoría (N:M):** una receta puede pertenecer a varias categorías y cada categoría puede agrupar distintas recetas, mediante la tabla `receta_categorias`.
- **Usuario–Reseña y Receta–Reseña (1:N):** cada reseña pertenece a un usuario y a una receta. Un usuario puede escribir varias reseñas y una receta puede recibir varias.

También se incorporaron restricciones de integridad, índices y disparadores para mantener la coherencia de los datos y facilitar su gestión.


![Diagrama de entidades y relaciones de Cooked.](imagenes/modelo-relacional-COOKED.jpeg){#fig-modelo-datos width=65%}


## Integración con las funcionalidades de la aplicación

Para implementar el modelo de datos en Angular se han utilizado `**interfaces TypeScript**` que describen las estructuras con las que trabaja la aplicación, como los usuarios y las recetas. Estas permiten definir los campos y tipos esperados y comprobar su uso durante el desarrollo.

Se mantienen los nombres de los campos utilizados por la API para facilitar la correspondencia entre los datos recibidos y su uso en Angular. Por ejemplo, el modelo de una receta agrupa la información que PostgreSQL almacena en varias tablas: datos básicos, autor, ingredientes, pasos y categorías.

La aplicación separa las responsabilidades entre componentes, servicios y acceso a datos. En Angular, los componentes gestionan la interacción y presentan la información, mientras que los servicios se comunican con la API. En el backend, las rutas gestionan las peticiones y la validación de entrada, y los servicios realizan las consultas a PostgreSQL.

Un ejemplo de esta integración es la consulta del detalle de una receta. El componente solicita la información mediante un servicio Angular, la API recupera los datos relacionados de PostgreSQL y devuelve una respuesta que permite presentar la receta junto con su autor, ingredientes, pasos y categorías.

Se ha optado por esta organización porque permite separar responsabilidades y resulta suficiente para las funcionalidades desarrolladas en esta iteración.


# Desarrollo de funcionalidades y decisiones técnicas

## Funcionalidades implementadas

| Funcionalidad | Trabajo realizado y resultado | Responsable | Tarea de Jira |
|---|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

[COMPLETAR: explicar brevemente los principales avances del equipo, incluidos los que no se centran en el modelo de datos. Por cada avance, indicar qué se añadió, qué necesidad resuelve y cuál es su alcance real.]

<!-- Esta sección describe resultados; evitar repetir toda la planificación del backlog. No presentar las pantallas provisionales como funcionalidades terminadas. -->

## Tecnologías, librerías y decisiones relevantes

La aplicación utiliza Angular y TypeScript para la interfaz, Node.js con Express para la API y PostgreSQL como base de datos. El uso de interfaces permite describir las estructuras de datos del frontend, mientras que PostgreSQL facilita la persistencia de información relacionada y la aplicación de restricciones para mantener su integridad.

| Decisión | Motivo |
|---|---|
| Interfaces TypeScript para los modelos | Definir los datos esperados y detectar incompatibilidades durante la compilación, sin añadir código en ejecución. |
| Separación entre componentes, servicios y consultas | Mantener responsabilidades diferenciadas y facilitar el mantenimiento y el trabajo del equipo. |
| PostgreSQL para la persistencia | Representar las relaciones entre los datos y utilizar restricciones y claves externas para mantener su integridad. |

[COMPLETAR: añadir únicamente las librerías nuevas o decisiones relevantes de esta iteración y explicar su finalidad y el motivo de elección. Si las tecnologías anteriores ya se justificaron en el anteproyecto, mantener esta explicación como contexto breve.]

# Verificación y resultados

[COMPLETAR: indicar qué pruebas se realizaron, con qué herramientas y si fueron manuales o automatizadas. Identificar la versión probada.]

| Comprobación | Resultado esperado | Resultado obtenido |
|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

[COMPLETAR: resumir los resultados y las limitaciones detectadas. Una compilación correcta complementa las pruebas de funcionamiento, pero no las sustituye.]

<!-- Añadir unas pocas capturas representativas de la interfaz o de la API, ocultando credenciales y tokens. -->

# Análisis del rendimiento del sprint anterior

## Resultados del dashboard

- **Sprint analizado y periodo:** [COMPLETAR].
- **Fecha de consulta del dashboard:** [COMPLETAR].

<!-- Incluir una captura del dashboard creado en la iteración 0. -->

| Indicador disponible en el dashboard | Valor | Interpretación |
|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

[COMPLETAR: comparar lo planificado con lo terminado e interpretar las gráficas reales del dashboard. Explicar las tareas pendientes y los cambios de alcance. No inventar métricas ni interpretar las estimaciones como horas si esa no es la unidad del equipo.]

## Dificultades y mejoras acordadas

| Dificultad observada | Efecto en el trabajo | Mejora acordada para el sprint actual |
|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

# Conclusiones y trabajo pendiente

[COMPLETAR: resumir qué objetivos se alcanzaron, cómo el modelo de datos facilita el desarrollo y cuáles fueron las principales dificultades resueltas.]

[COMPLETAR: indicar qué quedó pendiente y cuáles serán los próximos pasos. Distinguir los compromisos de esta iteración de las mejoras futuras.]

# Referencias

- Enunciado de «Proyecto: iteración #1. Data Models», Campus Virtual de la ULL. [COMPLETAR: enlace].
- Repositorio del proyecto Cooked: <https://github.com/SyTW2627/E06_Cooked>. Versión: [COMPLETAR].
- Tablero y dashboard de Jira del equipo. [COMPLETAR: enlace y fecha de consulta].
- [COMPLETAR: documentación técnica realmente consultada, si procede].
