# Introducción y objetivos de la iteración

Cooked es una aplicación web de recetas y planificación alimentaria desarrollada con Angular en el frontend, Node.js y Express en el backend y PostgreSQL para la persistencia de datos.

Durante la tercera iteración, del 13 al 20 de noviembre de 2026, el equipo incorporó el sistema recomendador a partir de las funcionalidades de usuarios, recetas, reseñas e interfaz desarrolladas previamente. El objetivo fue ofrecer recetas adaptadas a las preferencias y valoraciones del usuario y disponer de una alternativa cuando no hubiera historial suficiente.

Esta iteración corresponde al **SPRINT 4 de Jira**. La numeración del informe sigue la de las iteraciones de la práctica: el informe anterior, Sprint 2, correspondía al SPRINT 3 de Jira.

El alcance también incluyó la edición de recetas y tareas de pruebas unitarias y de extremo a extremo. El informe se limita a este periodo; las funcionalidades de cocina guiada, imágenes por paso y temporizadores corresponden a iteraciones posteriores.

> **Borrador para revisión del equipo.** La planificación y el cierre se documentan con las capturas de Jira facilitadas. Queda pendiente adjuntar las capturas funcionales, las salidas de pruebas de esta iteración y confirmar los detalles internos del algoritmo que se indican en el apartado de verificación.

# Análisis, diseño y planificación

## Funcionalidades seleccionadas y objetivo del sprint

La meta registrada en Jira fue ofrecer recomendaciones adaptadas a las preferencias y valoraciones del usuario, incluyendo una alternativa para cuentas sin historial e integrando los resultados en la aplicación.

Para alcanzar este objetivo se dividió el trabajo en tres bloques relacionados:

- **Datos y acceso:** modelo de preferencias, API para consultarlas y modificarlas y endpoint autenticado de recomendaciones.
- **Cálculo de recomendaciones:** método por contenido, filtrado colaborativo basado en valoraciones, alternativa sin historial y combinación de resultados con orden y motivos.
- **Integración y verificación:** formulario de preferencias, pantalla «Recomiéndame», espacios de Inicio y pruebas automatizadas.

La edición de recetas se incluyó como una mejora adicional de la gestión de contenidos ya existente.

## Organización del equipo y sprint backlog

El reparto mantuvo las áreas de trabajo del equipo, adaptándolas al sistema recomendador:

- **Joel Francisco Escobar Socas:** modelo y API de preferencias, endpoint autenticado de recomendaciones y pruebas de usuarios y del algoritmo recomendador.
- **Ismael Acosta Febles:** métodos de recomendación, combinación y orden de los resultados, edición de recetas y pruebas unitarias de recetas.
- **Gonzalo Barroso González:** formulario de preferencias, pantalla «Recomiéndame», integración en Inicio y pruebas de sesión y de recomendaciones desde la interfaz.

El cierre de Jira recoge **18 tareas finalizadas y 15 puntos de historia**, con **5 puntos por integrante**. Como en el informe anterior, el equipo utilizó la referencia acordada en clase para estimar el trabajo. Los puntos expresan estimaciones y no constituyen un registro de horas reales.

**Tareas de Joel — 5 puntos**

| Tarea | Trabajo realizado | Puntos |
|---|---|---:|
| SCRUM-43 | Diseñar e implementar el modelo de datos de preferencias del usuario | 0,5 |
| SCRUM-44 | Implementar la API para consultar y modificar las preferencias | 1 |
| SCRUM-101 | Implementar el endpoint autenticado de recomendaciones y sus validaciones | 1 |
| SCRUM-105 | Tests unitarios de usuarios | 1 |
| SCRUM-108 | Tests de extremo a extremo de usuarios | 1 |
| SCRUM-112 | Tests unitarios del algoritmo recomendador | 0,5 |

**Tareas de Ismael — 5 puntos**

| Tarea | Trabajo realizado | Puntos |
|---|---|---:|
| SCRUM-51 | Implementar el cálculo de recomendaciones por preferencias | 1 |
| SCRUM-98 | Implementar recomendaciones para usuarios sin historial o con información insuficiente | 1 |
| SCRUM-99 | Implementar el filtrado colaborativo basado en valoraciones | 1 |
| SCRUM-100 | Combinar los métodos y generar el orden y los motivos de recomendación | 0,5 |
| SCRUM-104 | Tests unitarios de recetas | 1 |
| SCRUM-107 | Editar recetas | 0,5 |

**Tareas de Gonzalo — 5 puntos**

| Tarea | Trabajo realizado | Puntos |
|---|---|---:|
| SCRUM-50 | Crear el formulario de preferencias y conectarlo con la API | 1 |
| SCRUM-102 | Implementar la pantalla «Recomiéndame» y conectarla con la API | 1 |
| SCRUM-103 | Integrar recomendaciones en los espacios acordados de Inicio | 0,5 |
| SCRUM-106 | Tests unitarios de sesión | 1 |
| SCRUM-109 | Tests de extremo a extremo de sesión | 0,5 |
| SCRUM-110 | Tests de extremo a extremo de «Recomiéndame» | 1 |

Todas las tareas de estas tablas figuran como finalizadas en la captura de cierre.

![Actividades finalizadas del SPRINT 4 de Jira, correspondiente al Sprint 3 de la práctica.](imagenes/actividades-sprint-3.png){#fig-actividades width=100%}

Las capturas aportadas muestran el alcance final. Para afirmar que no hubo cambios durante el sprint sería necesario consultar también el historial de incorporaciones, retiradas y modificaciones de estimaciones de Jira.

# Evolución del modelo de datos

## Cambios realizados en esta iteración

La persistencia de preferencias permite conservar la configuración del usuario y reutilizarla al solicitar recomendaciones. La ampliación del modelo se apoya en las tablas de usuarios, categorías e ingredientes existentes.

| Elemento | Funcionalidad |
|---|---|
| `preferencias_usuario` | Mantener la configuración de preferencias asociada a cada usuario. |
| `preferencias_usuario_categorias` | Relacionar al usuario con las categorías elegidas para orientar sus recomendaciones. |
| `preferencias_usuario_ingredientes_excluidos` | Registrar los ingredientes que el usuario desea excluir de los resultados. |
| Usuarios, recetas, categorías, ingredientes y reseñas existentes | Aportar los datos de identidad, contenido y valoraciones necesarios para calcular recomendaciones. |

Separar las relaciones de categorías e ingredientes excluidos permite registrar varias elecciones por usuario sin almacenar listas de identificadores dentro de un campo de texto.

Las preferencias de selección y las exclusiones tienen funciones distintas: las primeras orientan la afinidad de los resultados, mientras que las segundas expresan restricciones que deben respetarse al seleccionar las recetas. Estas exclusiones son una configuración de la aplicación y no sustituyen la revisión de ingredientes por parte del usuario.

## Integración con las funcionalidades existentes

El recomendador reutiliza el catálogo y las reseñas incorporados en las iteraciones anteriores. Las valoraciones aportan información para el filtrado colaborativo, mientras que las categorías y los ingredientes permiten relacionar el contenido con las preferencias declaradas.

El usuario se identifica mediante la sesión autenticada. De esta manera, la configuración consultada y modificada corresponde a su cuenta y las recomendaciones se calculan para ese mismo usuario.

La separación entre la configuración persistida y el cálculo de resultados permite modificar las preferencias sin tener que volver a crear la cuenta ni duplicar las recetas del catálogo.

# Desarrollo de funcionalidades y decisiones técnicas

## Preferencias y acceso autenticado

Se implementó la API para consultar y modificar las preferencias personales, junto con el formulario que permite gestionarlas desde Angular. Este flujo conecta las elecciones del usuario con los datos utilizados por el recomendador.

También se incorporó un endpoint autenticado para obtener las recomendaciones. La tarea incluye las validaciones de entrada, de modo que el backend comprueba la petición antes de ejecutar el cálculo y devolver los resultados.

La autenticación se reutiliza de la gestión de sesión existente. La identidad del usuario procede de la sesión validada por el backend, evitando depender de que el cliente indique libremente la cuenta para la que desea operar.

**Evidencia pendiente:** añadir una captura del formulario de preferencias y una petición autenticada de recomendaciones con su respuesta. Confirmar las rutas y parámetros concretos contra la versión del repositorio correspondiente al cierre del sprint.

## Métodos de recomendación

El sistema incorpora tres métodos independientes, que calculan una puntuación entre 0 y 1 para cada receta candidata, y una etapa posterior que los combina.

| Método o etapa | Tarea | Finalidad |
|---|---|---|
| Por contenido | SCRUM-51 | Recomendar recetas parecidas a las que el usuario valoró bien. |
| Popularidad | SCRUM-98 | Ofrecer resultados a cuentas sin historial o con información insuficiente. |
| Filtrado colaborativo | SCRUM-99 | Recomendar lo que gustó a usuarios con valoraciones parecidas. |
| Combinación y ordenación | SCRUM-100 | Integrar los métodos, ordenar los resultados y generar el motivo. |

**Por contenido.** Cada receta se describe por los términos que contiene: sus categorías y sus ingredientes. Cada término tiene un peso (técnica TF-IDF): los poco frecuentes en el catálogo pesan más que los que aparecen en casi todas las recetas. A partir de las recetas que el usuario ha valorado se construye su perfil: las que puntuó alto suman y las que puntuó bajo restan. Cada receta recibe una puntuación entre 0 y 1 según lo parecida que sea a ese perfil. Si el usuario no ha valorado ninguna receta con 4 estrellas o más, este método no se aplica.

**Popularidad.** Es la alternativa para cuentas nuevas. Se basa en la valoración media de cada receta, ajustada por el número de reseñas para que una receta con un solo voto alto no supere a otra con muchos votos buenos. Además, si la receta pertenece a una de las categorías favoritas que el usuario indicó en sus preferencias, suma un extra.

**Filtrado colaborativo.** Busca usuarios con gustos parecidos al del usuario, comparando sus valoraciones en las recetas que han probado los dos (como mínimo dos recetas en común), y predice la nota que daría a cada receta nueva a partir de los cinco vecinos (vecinos = usuarios con mayor similitud). Si no encuentra a nadie o ninguna predicción es positiva, no se aplica.

**Combinación.** La puntuación final mezcla los métodos que se aplican al usuario, con un peso de 0,5 para contenido, 0,3 para popularidad y 0,2 para colaborativo. Antes, se descartan las recetas propias, las ya valoradas, las que llevan ingredientes excluidos por el usuario y las que no cumplen los filtros. Se devuelven las seis mejores, cada una con su afinidad (de 0 a 100) y un motivo que explica por qué se propone. Todo esto se calcula en el backend, de modo que las pantallas reciben un resultado común. Gracias a la popularidad (y el formulario de preferencias), una **cuenta nueva** ya obtiene recomendaciones desde el primer acceso, sin necesidad de valoraciones previas.

![Tabla visual del método de combinación.](imagenes/tabla-metodo-combinar.png){#fig-combinar width=90%}


## Integración en la interfaz

Se desarrolló la pantalla «Recomiéndame» y se conectó con la API. También se integraron recomendaciones en los espacios acordados de Inicio, reutilizando el resultado calculado por el backend.

El formulario de preferencias completa este recorrido: el usuario configura sus elecciones y posteriormente consulta propuestas adaptadas a esa configuración. Las tarjetas permiten continuar hacia la ficha de la receta y consultar sus ingredientes, pasos y reseñas.

La integración debe contemplar tanto la respuesta con recetas como los estados de carga, error y ausencia de resultados. La evidencia final de estas situaciones se incorporará con las capturas y pruebas de interfaz correspondientes.

**Evidencia pendiente:** añadir capturas de «Recomiéndame» y de los espacios de recomendaciones en Inicio, preferiblemente con ejemplos de una cuenta con historial y otra sin historial suficiente.

## Edición de recetas

La tarea SCRUM-107 incorporó la edición de recetas, ampliando la gestión de contenidos desarrollada en el sprint anterior. El formulario de creación se reutiliza en modo edición: carga los datos de la receta, permite modificarlos y guarda los cambios en una sola operación. Al guardar, el valor nutricional se recalcula con los ingredientes resultantes.

![Formulario para editar receta.](imagenes/editar-receta.PNG){#fig-editar-receta width=90%}

**Evidencia pendiente:** incorporar una captura del formulario en modo edición y comprobar qué campos y controles de autorización estaban disponibles en la versión del cierre.

# Verificación y resultados

## Pruebas automatizadas incorporadas

El backlog recoge siete tareas de pruebas, todas finalizadas. Para separar la implementación de las pruebas de su resultado de ejecución, se presenta el estado acreditado por Jira y se reserva la salida de los comandos como evidencia adicional.

| Tarea | Tipo | Área | Estado en Jira |
|---|---|---|---|
| SCRUM-104 | Unitarias | Recetas | Finalizado |
| SCRUM-105 | Unitarias | Usuarios | Finalizado |
| SCRUM-106 | Unitarias | Sesión | Finalizado |
| SCRUM-112 | Unitarias | Algoritmo recomendador | Finalizado |
| SCRUM-108 | Extremo a extremo | Usuarios | Finalizado |
| SCRUM-109 | Extremo a extremo | Sesión | Finalizado |
| SCRUM-110 | Extremo a extremo | «Recomiéndame» | Finalizado |

Las pruebas unitarias se desarrollaron con Vitest y las pruebas de extremo a extremo con Playwright. Las primeras permiten comprobar reglas y respuestas de unidades concretas; las segundas verifican recorridos de usuario desde la interfaz.

Las pruebas unitarias de recetas (SCRUM-104) comprueban las reglas del módulo de recetas, y las del algoritmo (SCRUM-112) cubren los tres métodos y su combinación.

![Test unitarios sistema recomendador.](imagenes/test-recomendador.png){#fig-test-recomendador width=90%}

**Evidencia pendiente:** añadir la salida de Vitest y de Playwright correspondiente a esta iteración, indicando el commit, los comandos ejecutados, el navegador o proyecto utilizado y los resultados. No se incluyen cifras de pruebas ejecutadas durante sprints posteriores.

## Casos funcionales que deben acompañar a la entrega

La siguiente tabla sirve para reunir la verificación funcional del incremento. Los resultados deben completarse con las evidencias del equipo antes de entregar el informe.

| Comprobación | Resultado esperado | Evidencia pendiente |
|---|---|---|
| Guardar y volver a consultar preferencias | Recuperar la configuración de la misma cuenta. | Captura o test del flujo. |
| Solicitar el endpoint sin sesión válida | Rechazar el acceso a la operación privada. | Test o respuesta HTTP. |
| Consultar resultados desde «Recomiéndame» e Inicio | Mostrar las recetas devueltas y permitir abrir sus fichas. | Capturas de ambas pantallas. |

## Alcance de los resultados disponibles

Las evidencias de Jira permiten confirmar el cierre de las tareas planificadas según su estado final. Por sí solas no acreditan un número concreto de tests superados ni permiten reconstruir todas las condiciones de ejecución. La versión final del informe debe adjuntar esas salidas antes de presentar la verificación como completa.

# Análisis del rendimiento y comparación con el sprint anterior

## Resultados del dashboard

El gráfico del SPRINT 4 de Jira comienza con 15 puntos de historia pendientes y termina en cero. La línea de trabajo restante permanece horizontal durante los primeros días y empieza a descender a partir del 16 de noviembre.

La reducción se produce de forma escalonada entre los días 16 y 19, hasta alcanzar cero antes del cierre del día 20. Durante buena parte del periodo, el trabajo restante se mantiene por encima de la línea ideal, aunque el alcance final se completa dentro del plazo.

![Burndown del Sprint 3 de la práctica, denominado SPRINT 4 en Jira.](imagenes/sprint-3-burndown.png){#fig-burndown-actual width=100%}

La gráfica representa puntos pendientes y momentos de cierre, no el tiempo efectivo de programación. Por tanto, el tramo inicial sin descensos no demuestra ausencia de trabajo: puede incluir tareas en desarrollo que todavía no se habían marcado como finalizadas.

## Comparativa entre ambos sprints

![Burndown del Sprint 2 de la práctica, incluido en el informe anterior.](imagenes/sprint-2-burndown.png){#fig-burndown-anterior width=100%}

| Indicador | Sprint 2 de la práctica | Sprint 3 de la práctica |
|---|---|---|
| Nombre en Jira | SPRINT 3 | SPRINT 4 |
| Periodo | 6–13 de noviembre de 2026 | 13–20 de noviembre de 2026 |
| Tareas finalizadas | 23 | 18 |
| Puntos finales completados | 15 | 15 |
| Puntos por integrante | 5 | 5 |
| Foco principal | Funcionalidades básicas, perfil, social e interfaz | Recomendador, integración y pruebas |

Ambos sprints cerraron 15 puntos de historia. El número de tareas se redujo de 23 a 18, pero sus contenidos son diferentes. Esta diferencia no permite concluir que hubiera una reducción de productividad: el tamaño y la división de las tareas no son equivalentes entre iteraciones.

El informe anterior documentó incorporaciones, retiradas y ajustes de estimación. Para este sprint se dispone del listado final y de la gráfica, pero no del historial detallado de cambios. La comparación se realiza, por tanto, sobre el alcance final registrado.

## Dificultades y aspectos a mejorar

El cierre de tareas en la segunda mitad del sprint señala una oportunidad de mejora en el seguimiento. Se propone dividir las integraciones en incrementos verificables y registrar el cierre cuando cada tarea cumpla sus criterios de aceptación.

El recomendador también requiere coordinar la persistencia de preferencias, los métodos de cálculo y la presentación de resultados. Acordar de antemano el formato de respuesta y los casos de falta de historial facilita que backend y frontend evolucionen de forma coherente.

Durante el desarrollo se encontraron las siguientes dificultades:

- **Dominio de la popularidad en el orden.** Al combinar los tres métodos, el motivo mostrado siempre era el de popularidad, de modo que las recomendaciones parecían iguales para todos los usuarios. Se resolvió con una regla para el motivo (se prefiere el método personalizado cuando su puntuación supera un umbral) y se ajustaron los pesos.
- **Métodos con escalas distintas.** Cada método produce un valor en una escala diferente (media de valoración de 1 a 5, similitud del coseno de 0 a 1, predicción de valoración), por lo que no se podían combinar directamente. Se normalizó cada puntuación al rango de 0 a 1 antes de aplicar los pesos.
- **Métodos que no aplican a todos los usuarios.** Un usuario sin valoraciones no tiene perfil por contenido ni vecinos. Para que ese caso no penalizara, la media ponderada se calcula solo sobre los métodos que sí aplican a ese usuario (si es cuenta nueva, solo recomienda por popularidad teniendo en cuenta preferencias e ingredientes excluidos)

Para próximas iteraciones se proponen estas acciones:

- Definir casos de aceptación para usuarios con historial, sin historial y con restricciones que dejen pocos resultados.
- Conservar ejemplos reproducibles de preferencias, valoraciones y recomendaciones obtenidas.
- Registrar las ejecuciones de pruebas junto con el commit al que corresponden.
- Reunir capturas y evidencias durante el desarrollo, evitando reconstruirlas con versiones posteriores.
- Documentar los cambios de alcance y sus motivos cuando se produzcan.

[falta]**Revisión pendiente del equipo:** completar con las incidencias de Joel y Gonzalo en sus tareas, si las hubo. Las propuestas anteriores son mejoras de proceso; no se presentan como incidencias observadas.


# Conclusiones y trabajo pendiente

La tercera iteración incorporó el sistema recomendador a Cooked, conectando las preferencias del usuario, el cálculo de propuestas y su presentación en «Recomiéndame» e Inicio. Se contemplaron las valoraciones y la falta de historial suficiente, y se añadió la generación de motivos para acompañar las recomendaciones.

También se completaron tareas de edición de recetas y pruebas automatizadas. El cierre de Jira recoge 18 tareas finalizadas y 15 puntos de historia, repartidos en 5 puntos por integrante.

El siguiente trabajo funcional se orienta a la despensa, la planificación y la cocina guiada. Estas funcionalidades se mencionan como continuación del proyecto y no como resultados de esta iteración. La tarea de notificaciones retirada en el sprint anterior debe revisarse en el backlog, sin considerarla resuelta a partir de estas evidencias.

Antes de entregar este borrador queda completar la documentación del algoritmo, adjuntar las capturas funcionales y las salidas de pruebas de la iteración y validar las incidencias con el equipo.
