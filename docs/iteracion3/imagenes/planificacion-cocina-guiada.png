# Objetivo de la iteración

Durante la semana del 23 de noviembre de 2026 incorporamos el modo **Cocina guiada** a Cooked. El objetivo era que una persona pudiera abrir una receta, ajustar las raciones y seguir los pasos a su ritmo. Si interrumpía la preparación, debía poder volver al paso que había dejado pendiente. El equipo también trabajó en la despensa inteligente, el planificador y la automatización de las pruebas.

# Planificación y sprint backlog

La siguiente tabla recoge las tareas y estimaciones visibles en la captura de planificación del 22 de noviembre. Las seis tareas de Cocina guiada asignadas a Joel sumaban **5 puntos de historia**.

| Responsable | Tarea | Trabajo previsto | Puntos |
|---|---|---|---:|
| Joel | SCRUM-79 | Diseñar el modelo de datos de Cocina guiada | 0,5 |
| Joel | SCRUM-56 | Iniciar una preparación y ajustar las raciones | 1 |
| Joel | SCRUM-57 | Seguir los pasos de una receta | 1 |
| Joel | SCRUM-58 | Utilizar temporizadores | 1 |
| Joel | SCRUM-59 | Guardar y recuperar el progreso | 1 |
| Joel | SCRUM-60 | Finalizar una preparación y registrarla en el historial | 0,5 |
| Ismael | SCRUM-54 | Identificar recetas que aprovechan la despensa | 1 |
| Ismael | SCRUM-55 | Mostrar los ingredientes y las cantidades que faltan | 1 |
| Ismael | SCRUM-113 | Probar de extremo a extremo las recetas y las reseñas | 0,5 |
| Gonzalo | SCRUM-114 | Configurar la integración continua (CI/CD en Jira) | 0,5 |
| Gonzalo | SCRUM-80 | Diseñar el modelo de datos del planificador y de la lista de compra | 0,5 |

![Tareas, responsables y estimaciones que se veían en Jira el 22 de noviembre.](imagenes/planificacion-cocina-guiada.png){#fig-planificacion-cocina width=100%}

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

# Trabajo del equipo y verificación

El trabajo de despensa se centró en identificar qué recetas se pueden preparar con los ingredientes disponibles y qué cantidades faltan para las demás. En el planificador, Gonzalo trabajó en las propuestas de comidas y en la generación de la lista de ingredientes. Ismael incorporó pruebas de extremo a extremo de recetas y reseñas. [Propuestas de comidas (SCRUM-62)](https://github.com/SyTW2627/E06_Cooked/pull/89) · [Lista de ingredientes (SCRUM-63)](https://github.com/SyTW2627/E06_Cooked/pull/91) · [Pruebas de recetas y reseñas (SCRUM-113)](https://github.com/SyTW2627/E06_Cooked/pull/87)

El 25 de noviembre, durante la verificación de la pausa y la reanudación, pasaron las 713 pruebas de backend disponibles en esa revisión y la compilación del frontend terminó correctamente. En GitHub Actions, el flujo de integración ejecuta primero las pruebas unitarias del backend y del frontend. Si ambas suites pasan, ejecuta las pruebas de extremo a extremo con Playwright en Chromium y una base de datos PostgreSQL de prueba.

Durante la integración de SCRUM-60, Vitest se detuvo al cargar las rutas. La prueba sustituía el servicio de preparaciones por una versión simulada a la que le faltaba la función `finalizarPreparacion` que utilizaba el enrutador. En la comprobación posterior del 29 de noviembre, el archivo de pruebas de estado de las preparaciones ejecutó correctamente sus **32 casos**.

# Rendimiento respecto a la iteración anterior

En la iteración 3, dedicada al recomendador y denominada **SPRINT 4 en Jira**, el equipo cerró **18 tareas y 15 puntos de historia**, cinco por integrante. El gráfico del dashboard mantuvo los 15 puntos pendientes durante los primeros días. Los cierres se concentraron entre el 16 y el 19 de noviembre, y el equipo llegó al cierre del día 20 con cero puntos pendientes.

![Trabajo pendiente en la iteración 3, utilizada como referencia para la comparación.](imagenes/burndown-iteracion3.png){#fig-burndown-recomendador width=100%}

**Pendiente para cerrar el informe.** Incorporar el informe de cierre y el gráfico de trabajo pendiente de Jira del sprint de Cocina guiada. Con ellos se podrán completar las fechas oficiales, el listado final de tareas y los puntos previstos y completados, y comparar en qué días se cerró el trabajo en ambas iteraciones.

<!-- Colocar aquí la captura del cierre de Jira y el burndown del sprint de Cocina guiada. Sustituir el párrafo pendiente por los datos y la comparación. -->
