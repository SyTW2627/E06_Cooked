# Objetivo de la iteración

Durante la semana del 23 de noviembre de 2026 incorporamos el modo **Cocina guiada**, **Mi Despensa** y el **Planificador semanal** a Cooked.

El objetivo de la **Cocina guiada** era que una persona pudiera abrir una receta, ajustar las raciones y seguir los pasos a su ritmo. Si interrumpía la preparación, debía poder volver al paso que había dejado pendiente. El equipo también trabajó en la despensa inteligente, el planificador y la automatización de las pruebas.

En el caso de **Mi despensa**, el objetivo era que el usuario pudiera registrar los ingredientes que tiene en casa, con su cantidad, y consultar qué recetas puede preparar con ellos y qué le falta para las demás.

El **Planificador de menús** debía permitir organizar las comidas de varios días y generar la lista de ingredientes pendientes, que el usuario puede editar y marcar a medida que compra.

# Planificación y sprint backlog

La siguiente tabla recoge las tareas y estimaciones visibles en la captura de planificación del 22 de noviembre. Las seis tareas de Cocina guiada asignadas a Joel sumaban 5 puntos de historia, Ismael se encargó de las tareas de Mi Despensa, con 5 puntos de historia y Gonzalo desarrolló las tareas correspondientes al Planificador, además de la integración continua, con una cantidad de 5 puntos de historia.

| Responsable | Tarea | Trabajo previsto | Puntos |
|---|---|---|---:|
| Joel | SCRUM-79 | Diseñar el modelo de datos de Cocina guiada | 0,5 |
| Joel | SCRUM-56 | Iniciar una preparación y ajustar las raciones | 1 |
| Joel | SCRUM-57 | Seguir los pasos de una receta | 1 |
| Joel | SCRUM-58 | Utilizar temporizadores | 1 |
| Joel | SCRUM-59 | Guardar y recuperar el progreso | 1 |
| Joel | SCRUM-60 | Finalizar una preparación y registrarla en el historial | 0,5 |
| Ismael | SCRUM-54 | Identificar recetas que aprovechan la despensa | 1 |
| Ismael | SCRUM-52 | Consultar y gestionar ingredientes disponibles | 1 |
| Ismael | SCRUM-53 | Gestionar cantidades y unidades compatibles | 1 |
| Ismael | SCRUM-55 | Mostrar los ingredientes y las cantidades que faltan | 1 |
| Ismael | SCRUM-78 | Diseñar modelo de datos Despensa inteligente | 0,5 |
| Ismael | SCRUM-113 | Tests e2e: recetas y reseñas | 0,5 |
| Gonzalo | SCRUM-114 | Configurar la integración continua (CI/CD) | 0,5 |
| Gonzalo | SCRUM-80 | Diseñar el modelo de datos del planificador y de la lista de compra | 0,5 |
| Gonzalo | SCRUM-62 | Obtener propuestas de comida | 1 |
| Gonzalo | SCRUM-64 | Editar la lista y marcar productos comprados | 1 |
| Gonzalo | SCRUM-63 | Generar la lista de ingredientes pendientes | 1 |
| Gonzalo | SCRUM-61 | Crear y editar un menu de varios días | 1 |

![Tareas, responsables y estimaciones que se veían en Jira el 22 de noviembre.](imagenes/sprint1.PNG){#fig-planificacion-cocina width=100%}
![Tareas, responsables y estimaciones que se veían en Jira el 22 de noviembre.](imagenes/sprint2.PNG){#fig-planificacion-cocina width=100%}

# Desarrollo de Cocina guiada

## Inicio de la preparación y ajuste de raciones

Desde la ficha de una receta, el usuario pulsa **«Cocinar esta receta»** y elige para cuántas personas va a cocinar. El servidor crea una preparación vinculada a su cuenta y guarda en PostgreSQL una copia de los ingredientes y los pasos. Así, cada preparación tiene su propio progreso. Las cantidades se ajustan en proporción a las raciones elegidas. Por ejemplo, si la tortilla lleva cuatro huevos para dos raciones, al elegir cuatro raciones se muestran ocho huevos.

## Seguimiento de los pasos y temporizadores

La pantalla muestra los ingredientes, los pasos completados y la instrucción del paso actual. Cuando el usuario pulsa **«Completar paso y continuar»**, se guarda el avance y se presenta la siguiente instrucción.

![Tortilla de espinacas para dos raciones. El primer paso está completado y el segundo muestra la instrucción que toca realizar.](imagenes/pasos-cocina-guiada.png){#fig-pasos-cocina width=100%}

Los pasos que tienen una duración definida incluyen un temporizador. Al iniciarlo, el servidor guarda la hora a la que debe terminar. Cada segundo, la interfaz calcula cuánto falta restando la hora actual a esa hora de fin. Así, si la pestaña se queda en segundo plano o se recarga, el contador vuelve a mostrar el tiempo que realmente queda. Al pausarlo se guardan los segundos restantes y, al reanudarlo, se calcula una nueva hora de fin. El usuario decide cuándo ha terminado el paso.

## Recuperación, finalización e historial

Al volver a Cocina guiada, **«Mis preparaciones pendientes»** muestra las preparaciones en curso o pausadas. Al pulsar **«Continuar preparación»** se recuperan las raciones, el paso actual y los pasos que ya se habían completado.

Una vez completado el último paso, el usuario puede finalizar la preparación. También puede abandonarla antes de terminar. En ambos casos pasa al historial, donde se conservan el estado y el progreso alcanzado. Desde allí se puede consultar el detalle o eliminar ese registro. [Implementación de SCRUM-60](https://github.com/SyTW2627/E06_Cooked/commit/85c4cc9)

En la comprobación del 26 de noviembre, **Papas arrugadas** aparecía entre las pendientes con dos raciones y uno de tres pasos completados. En la misma cuenta, **Tortilla de espinacas** aparecía en el historial como finalizada, con dos raciones y sus dos pasos completados.

![Una misma cuenta conserva las papas pendientes y la tortilla finalizada en su historial.](imagenes/pendientes-e-historial.png){#fig-historial-cocina width=100%}

# Desarrollo de la Despensa Inteligente

## Modelo de datos

Se creó una nueva tabla en la base de datos para guardar la información necesaria de la despensa para cada usuario.
![Ejemplo de la base de datos sección Mi Despensa.](imagenes/BD-despensa.png){#fig-bd-despensa width=80%}

## Cantidades y unidades compatibles

Una receta puede pedir 500 **g** de un ingrediente, mientras que el usuario tiene registrado en su despensa que tiene 1 **kg** del mismo ingrediente. Por esta razón, se creó un módulo de unidades (g, kg, ml, l, cda, cdta y unidad) que convierte solo dentro de la misma familia. Además, también es capaz de estimar el peso de una unidad de ingrediente gracias a la comunicación con la API externa explicada en anteriores informes.

## Gestión de la despensa

Una API permite consultar, añadir, modificar y quitar ingredientes, validando la cantidad y la unidad. La página **«Mi despensa»** ofrece estas acciones con un aspecto que sigue el boceto del anteproyecto, queda pendiente por añadir una forma de generar una lista de ingredientes que faltan para una receta en formato PDF.

![Página «Mi despensa» con los ingredientes del usuario y las recetas que los aprovechan.](imagenes/mi-despensa.PNG){#fig-mi-despensa width=90%}

## Recetas que aprovechan la despensa

Un servicio calcula, para cada receta y número de raciones, qué ingredientes están cubiertos, cuáles lo están en parte y cuáles faltan,
usando las conversiones del módulo de unidades. Después ordena las recetas por lo que aprovechan la despensa. Es independiente del recomendador. 

## Ingredientes y cantidades que faltan

En la ficha de las recetas, cada ingrediente aparece como **En tu despensa** (verde), **Te faltan 60 g** (naranja) o sin etiqueta. Estas cantidades se recalculan dependiendo del número de raciones.

![Ficha de receta con los ingredientes disponibles o faltantes.](imagenes/ficha-despensa.png){#fig-ficha-despensa width=20%}

# Desarrollo Planificador

# Trabajo del equipo y verificación

El trabajo de despensa se centró en identificar qué recetas se pueden preparar con los ingredientes disponibles y qué cantidades faltan para las demás. En el planificador, Gonzalo trabajó en las propuestas de comidas y en la generación de la lista de ingredientes. Ismael incorporó pruebas de extremo a extremo de recetas y reseñas. [Propuestas de comidas (SCRUM-62)](https://github.com/SyTW2627/E06_Cooked/pull/89) · [Lista de ingredientes (SCRUM-63)](https://github.com/SyTW2627/E06_Cooked/pull/91) · [Pruebas de recetas y reseñas (SCRUM-113)](https://github.com/SyTW2627/E06_Cooked/pull/87)

El 25 de noviembre, durante la verificación de la pausa y la reanudación, pasaron las 713 pruebas de backend disponibles en esa revisión y la compilación del frontend terminó correctamente. En GitHub Actions, el flujo de integración ejecuta primero las pruebas unitarias del backend y del frontend. Si ambas suites pasan, ejecuta las pruebas de extremo a extremo con Playwright en Chromium y una base de datos PostgreSQL de prueba.

Durante la integración de SCRUM-60, Vitest se detuvo al cargar las rutas. La prueba sustituía el servicio de preparaciones por una versión simulada a la que le faltaba la función `finalizarPreparacion` que utilizaba el enrutador. En la comprobación posterior del 29 de noviembre, el archivo de pruebas de estado de las preparaciones ejecutó correctamente sus **32 casos**.

# Rendimiento respecto a la iteración anterior

En la iteración 3, dedicada al recomendador y denominada **SPRINT 4 en Jira**, el equipo cerró **18 tareas y 15 puntos de historia**, cinco por integrante. El gráfico del dashboard mantuvo los 15 puntos pendientes durante los primeros días. Los cierres se concentraron entre el 16 y el 19 de noviembre, y el equipo llegó al cierre del día 20 con cero puntos pendientes.

![Trabajo pendiente en la iteración 3, utilizada como referencia para la comparación.](imagenes/burndown-iteracion3.png){#fig-burndown-recomendador width=100%}


<!-- Colocar aquí la captura del cierre de Jira y el burndown del sprint de Cocina guiada. Sustituir el párrafo pendiente por los datos y la comparación. -->
