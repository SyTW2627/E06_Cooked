# Introducción y objetivos de la iteración

Al cierre de la cuarta iteración, Cooked ya permitía elegir una receta, planificarla y seguir sus pasos. En la quinta iteración, del 27 de noviembre al 4 de diciembre de 2026, el equipo conectó esos recorridos. Desde Inicio se puede retomar una preparación pendiente o consultar el planificador. Cuando se completa una comida planificada, la aplicación puede descontar los ingredientes utilizados de la despensa. También se incorporaron la descarga de la compra en PDF, las notificaciones y los filtros nutricionales.

Este informe toma como referencia los cambios integrados en la rama principal hasta la revisión del 4 de diciembre. Las solicitudes de integración enlazadas permiten consultar el código y las pruebas de cada entrega. 

[Historial del periodo](https://github.com/SyTW2627/E06_Cooked/compare/e3b9114...f10fec6).

# Análisis, diseño y planificación

## Funcionalidades seleccionadas y objetivo del sprint

El trabajo abordó tres necesidades de uso. La primera era facilitar el regreso a una actividad empezada, como cocinar o planificar la semana. La segunda era aprovechar la información que Cooked ya conocía, desde las existencias en la despensa hasta la composición nutricional de las recetas. La tercera era comprobar los efectos de estos cambios mediante pruebas, cobertura y análisis de calidad.

## Organización del equipo y sprint backlog

Jira registra **19 tareas finalizadas y 15 puntos de historia**. Cada integrante asumió 5 puntos. La depuración de datos y la ampliación de las pruebas se repartieron entre los tres, con una tarea asignada a cada persona para cada actividad.

**Joel Francisco Escobar Socas · 6 tareas · 5 puntos**

| Tarea | Trabajo asignado | Puntos |
|:---|:---|---:|
| SCRUM-115 | Compartir recetas entre amigos y comprobar JWT | 1 |
| SCRUM-118 | Tarjeta de cocina guiada en Inicio | 0,5 |
| SCRUM-119 | Depurar datos de la base de datos | 1 |
| SCRUM-124 | Integrar SonarCloud | 0,5 |
| SCRUM-125 | Completar pruebas | 1 |
| SCRUM-128 | Revisar la cocina guiada | 1 |

**Gonzalo Barroso González · 6 tareas · 5 puntos**

| Tarea | Trabajo asignado | Puntos |
|:---|:---|---:|
| SCRUM-117 | Tarjeta del planificador en Inicio | 1 |
| SCRUM-122 | Descontar ingredientes al completar una receta | 1 |
| SCRUM-123 | Completar pruebas | 1 |
| SCRUM-130 | Depurar datos de la base de datos | 0,5 |
| SCRUM-132 | Mejorar los buscadores | 1 |
| SCRUM-135 | Descargar la lista de la compra en PDF | 0,5 |

**Ismael Acosta Febles · 7 tareas · 5 puntos**

| Tarea | Trabajo asignado | Puntos |
|:---|:---|---:|
| SCRUM-116 | Indicador de afinidad en ficha y receta del día | 0,5 |
| SCRUM-120 | Filtro nutricional de «Recomiéndame» | 1 |
| SCRUM-126 | Cobertura de código | 0,5 |
| SCRUM-127 | Completar pruebas | 1 |
| SCRUM-131 | Depurar datos de la base de datos | 0,5 |
| SCRUM-133 | Mejorar la interfaz de «Mi despensa» | 0,5 |
| SCRUM-134 | Notificaciones | 1 |

![Listado de cierre de «SPRINT 6 - Mejora» en Jira. Las 19 tareas figuran como finalizadas.](imagenes/tareas-sprint6-jira.png){#fig-jira-tareas width=100%}


# Cobertura de código con Coveralls

GitHub Actions ejecuta las pruebas unitarias del backend y del frontend con Vitest y mide su cobertura con el proveedor V8. Cada componente genera un informe en formato LCOV que el flujo envía a Coveralls con una etiqueta propia (`backend` y `frontend`), y Coveralls los combina cuando terminan ambos.

La cobertura se calcula sobre la lógica de la aplicación: los archivos `.ts` del frontend y los `.js` del backend. Se excluyen las plantillas, los modelos, la configuración, las rutas y los archivos de arranque y conexión del servidor (`server.js` y `db.js`), que se verifican con las pruebas de extremo a extremo.

![Cobertura de backend y frontend.](imagenes/cubrimiento.png){#fig-cubrimiento width=30%}

# Análisis de calidad con SonarQube Cloud

Cuando pasan las pruebas unitarias, el siguiente trabajo prepara PostgreSQL, carga el esquema y los datos de prueba, arranca el backend y ejecuta Playwright en Chromium.

**Análisis de calidad con SonarQube Cloud (SCRUM-124).** Se configuró el análisis de `backend/src` y `frontend/src` para los cambios en la rama principal después de las pruebas de extremo a extremo. Durante la revisión, SonarQube señaló el uso de una etiqueta para identificar la acción externa. Se fijó la versión 8.5.1 mediante el identificador completo de su commit, de modo que el flujo ejecute esa revisión concreta. El 5 de diciembre se desactivó temporalmente este trabajo por la incidencia de permisos descrita en «Dificultades y aspectos a mejorar». Las pruebas unitarias y de extremo a extremo continuaron en el flujo. [PR 104](https://github.com/SyTW2627/E06_Cooked/pull/104).

# Evolución del modelo de datos

## Cambios realizados en esta iteración

| Cambio en PostgreSQL | Uso en Cooked |
|:---|:---|
| Campo `completado` en `menu_plato`, con valor inicial falso | Distingue las comidas pendientes de las realizadas y permite identificar los platos que quedan por descontar de la despensa. |
| Tabla `notificaciones_vistas`, con una fila por usuario y una marca temporal | Conserva hasta qué momento el usuario ha consultado sus avisos. |
| Datos de gofio, papas y piña de millo en el catálogo | Permiten registrar recetas canarias con ingredientes identificables y con sus valores nutricionales por 100 g. |
| Datos de demostración: 8 usuarios, 24 recetas y 79 reseñas | Permiten probar el recomendador, la afinidad y las notificaciones con una base de datos realista. |

## Integración con las funcionalidades existentes

La depuración de datos se repartió entre Joel (SCRUM-119), Gonzalo (SCRUM-130) e Ismael (SCRUM-131). En la base de desarrollo se revisaron las cuentas de prueba y se conservaron las cuentas del equipo y las ocho cuentas de demostración.

El registro de un plato completado pertenece al menú del usuario. La receta original sigue disponible para otras personas y para futuras planificaciones. En las notificaciones, el servicio consulta las reseñas, amistades y recetas compartidas, y usa la fecha de última consulta para distinguir los avisos recientes. [Cambios del planificador](https://github.com/SyTW2627/E06_Cooked/pull/103) · [Implementación de notificaciones](https://github.com/SyTW2627/E06_Cooked/pull/100).

# Desarrollo de funcionalidades y decisiones técnicas

## Indicador de afinidad

La ficha de cada receta muestra un porcentaje de afinidad con el usuario y su desglose por método. La afinidad combina tres métodos del recomendador con pesos distintos. Cuando un método no puede calcularse para esa persona, se omite y los pesos de los restantes se reescalan. 

![Afinidad en la ficha de una receta](imagenes/afinidad.png){#fig-afinidad width=40%}

## Notificaciones

Campana en la barra de navegación con tres avisos: reseñas recibidas en las recetas propias, solicitudes de amistad pendientes y recetas que otras personas han compartido. Marca como leído si se despliegan las notificaciones.

![Notificaciones desplegadas](imagenes/notificaciones.png){#fig-notificaciones width=30%}

## Despensa y lista de compra

Resolvimos una mejora pendiente de la iteración anterior. Para una receta y un número de raciones, añade a la lista de la compra los ingredientes que faltan en la despensa para una receta específica. Si el ingrediente ya está en la lista de la compra se actualiza la cantidad para evitar repetidos.

![Botón de "Añadir lo que falta a la compra" en una receta de Despensa](imagenes/lista-compra.png){#fig-lista-compra width=70%}

## Filtros nutricionales

Sección propia de filtros para datos nutricionales en la pestaña "Recomiéndame". Estos filtros se aplican antes de puntuar las recetas, por lo que excluyen a las recetas que no los cumplen. 

![Filtro nutricional en "Recomiéndame"](imagenes/filtro-nutricional.png){#fig-filtro-nutricional width=80%}


## Despensa inteligente

Al marcar una comida del menú como completada, Cooked agrupa los ingredientes que requiere y descuenta las cantidades disponibles en la despensa. Así, las existencias que se consultan al planificar la siguiente compra reflejan lo que se ha cocinado. [Actualización de la despensa](https://github.com/SyTW2627/E06_Cooked/pull/103).

## Planificador y lista de la compra

Al planificador hecho en el anterior sprint se le han puesto mejoras que hacen más sencillo al usuario el uso de la aplicación. Ha consistido en mostrarlo desde la pantalla home, descargar la listad e la comora en un formato PDF en vez del .txt que teníamos en la anterior iteración y también que al dar por completados platos los ingredientes que llevan sean descontados de la despensa, así se mantiene  actualizada siempre.

### Planificador en inicio

Ahora desde la pantalla home el usuario encuentra una sección donde puede ver como tiene planificada la semana, pudiendo alternar entre comida y cena.

![Planificador en home](imagenes/planificador-home.png){#fig-planificador-home width=100%}

### Descarga de lista de la compra

Si el usuario quiere descargar la lista de la compra ahora se le presentará en un formato adecuado con diseño y colores de la aplicación así como el logo. Se indican las cantidades que necesita para cada ingrediente y un cuadro al lado de cada ingrediente por si quiere ir marcando lo comprado.

![Lista de la compra](imagenes/lista-pdf.png){#fig-lista-pdf width=80%}

### Descuento de ingredientes al completar platos

Se ha añadido un botón en el planificador para marcar platos como completados, de dos modos:

- Le damos la opción al usuario de completarlos uno a uno, dándole a 'completar' que se encuentra dentro del botón '...'

- La otra forma es que los complete todos a la vez, para lo que hay un botón verde para completarlos a la vez.

Cuando el usuario completa un plato los ingredientes que haya usado para el mismo serán descontados de su despensa.

![Competar planificador](imagenes/completar.png){#fig-completar width=80%}

A parte de completar tambien se ha puesto un boón para limpiar el planificador entero.

## Mejoras de búsqueda

Esta tarea consistió en que nos dimos cuenta que al buscar recetas con palabras con tilde, si las escribíamos sin ella no se encontraban. Para ello en nuestra base de datos pusimos:

```
CREATE EXTENSION IF NOT EXISTS unaccent;
```

De esta forma da igual si el usuario escribe 'salmon' o 'salmón' que lo va a encontrar adecuadamente.

## Mejora de cocina guiada y temporizadores

Durante esta iteración se reorganizó la pantalla de cocina guiada para que resulte más fácil seguir una receta mientras se cocina. La lista de pasos distingue los que ya se han completado, el que se está realizando y los que quedan pendientes. Al consultar el paso actual, el usuario puede leer la instrucción completa y ver su imagen. También puede desplegar «Ajustar raciones» para recalcular las cantidades de los ingredientes de esa preparación. La @fig-cocina-paso-actual muestra cómo se presenta una receta que ya está en curso.

![Preparación en curso con un paso completado, el paso actual y los pasos pendientes.](imagenes/cocina-guiada-paso-actual.png){#fig-cocina-paso-actual width=80%}

En los pasos que tienen una duración definida, el temporizador muestra el tiempo restante en minutos y segundos. Un indicador circular permite apreciar de un vistazo cuánto queda. El usuario puede pausar la cuenta, reanudarla o añadir minutos si la elaboración necesita más tiempo. Por ejemplo, si al terminar la cuenta las papas todavía están duras, puede ampliar la cocción y completar el paso cuando compruebe que están en su punto. Los controles se muestran en la @fig-temporizador-paso.

![Temporizador de un paso con la cuenta atrás, el indicador circular y la opción de añadir minutos.](imagenes/temporizador-paso.png){#fig-temporizador-paso width=25%}

## Cocina guiada en el Inicio

Se incorporó la tarjeta «Continúa cocinando» a la pantalla de Inicio para que el usuario pueda volver directamente a la receta que estaba preparando. Si tiene varias preparaciones en curso o pausadas, Cooked muestra la que se actualizó más recientemente. La tarjeta incluye el nombre de la receta, su imagen cuando está disponible y el número de pasos completados respecto al total.

En la @fig-inicio-cocina-guiada se puede ver qué información tiene el usuario antes de pulsar «Retomar». Este botón abre la preparación seleccionada en el punto en el que se guardó. Así, quien vuelve a Cooked para continuar cocinando puede hacerlo desde la primera pantalla.

![Tarjeta «Continúa cocinando» en Inicio con el progreso de la receta y el botón «Retomar».](imagenes/inicio-cocina-guiada.png){#fig-inicio-cocina-guiada width=75%}

## Modificación del token de inicio de sesión

Cooked utilizaba un token de acceso con una duración limitada a 15 minutos de duración esto suponia que si una preparación en curso superaba ese tiempo la sesión podía caducar mientras la persona estaba cocinando. Para darle margen de actuación, se aumento ese limite de 15 minutos a 1 hora y se añadió un aviso que aparece cuando quedan cinco minutos o menos de sesión, como se muestra en la @fig-aviso-sesion.

Si el usuario elige continuar mientras la sesión sigue vigente, la aplicación solicita al servidor un nuevo token de acceso y actualiza la hora de caducidad. De esta manera puede seguir en la pantalla que tenía abierta sin introducir de nuevo sus credenciales. Si deja que el tiempo se agote, Cooked cierra la sesión y le ofrece volver a identificarse.

![Aviso de caducidad de la sesión con el tiempo restante y la opción para continuar.](imagenes/aviso-renovacion-sesion.png){#fig-aviso-sesion width=65%}

## Recuperación de preparaciones e historial

La recuperación del progreso se apoya en el trabajo de la cuarta iteración. Cooked guarda cada preparación por separado, con sus raciones, su estado y los pasos que se han completado. Por ejemplo, si una persona prepara papas arrugadas para dos y se detiene después de lavar las papas, al volver encuentra esa misma preparación con el primer paso completado. Puede continuar desde el segundo paso y conservar las cantidades que había elegido.

Además del acceso directo desde Inicio, «Mis preparaciones pendientes» permite elegir cuál retomar cuando hay varias elaboraciones abiertas. Al finalizar o abandonar una preparación, el historial recoge su estado y el progreso alcanzado. La @fig-preparaciones-historial muestra ambos casos: una preparación que todavía se puede continuar y otra que ya ha terminado.

![Vista de preparaciones pendientes e historial, con el estado y los pasos completados de cada elaboración.](imagenes/preparaciones-pendientes-historial.png){#fig-preparaciones-historial width=85%}


# Verificación y resultados

## Pruebas automatizadas incorporadas

Se añadieron pruebas para los filtros nutricionales, las notificaciones, se actualizo las pruebas de token y el servicio del planificador. La siguiente tabla recoge las comprobaciones observadas durante la iteración.

| Comprobación | Resultado observado |
|:---|:---|
| Pruebas unitarias en la ejecución de GitHub Actions del 3 de diciembre | Pasaron 795 pruebas del backend y 239 del frontend, 1.034 en total. |
| Pruebas de extremo a extremo en la misma ejecución | El trabajo de Playwright terminó correctamente. |
| Análisis de SonarQube Cloud | La puerta de calidad de la solicitud de integración figuró como aprobada. En la ejecución del 3 de diciembre sobre `main`, las pruebas pasaron y el escáner falló al intentar registrar el análisis por falta de autorización. |
| Cobertura | En la captura de Coveralls se observan los porcentajes individuales del backend y del frontend. El flujo también envía ambos informes para su consolidación. |

Los recuentos corresponden a la ejecución enlazada. El 4 de diciembre se integraron más pruebas, entre ellas las del servicio del planificador. Por ese motivo, la cifra de 1.034 documenta una revisión concreta de la aplicación. [Ejecución de GitHub Actions](https://github.com/SyTW2627/E06_Cooked/actions/runs/47162407411) · [Ampliación de pruebas](https://github.com/SyTW2627/E06_Cooked/pull/111).

# Análisis del rendimiento y comparación con el sprint anterior

## Resultados del dashboard


En la cuarta iteración, el equipo cerró 18 tareas y completó 15 puntos de historia. Para la quinta se ha podido reconstruir la secuencia de entregas en Git. Entre el 29 de noviembre y el 1 de diciembre se integraron el intercambio de recetas, la preparación pendiente en Inicio y el indicador de afinidad. El 29 de noviembre, junto con la opción de compartir recetas entre amigos, se incorporó la modificación del token de inicio de sesión. El 30 de noviembre se añadió la tarjeta de cocina guiada, que se integró en Inicio el 1 de diciembre y permite retomar la última preparación pendiente desde el paso en el que se dejó.

El 2 y el 3 de diciembre se integraron las mejoras del planificador, las notificaciones, los filtros nutricionales y el análisis de calidad. El 2 de diciembre también se integró el rediseño de cocina guiada. El 3 de diciembre se configuró el análisis de SonarQube Cloud para que se ejecutara en la rama principal después de las pruebas de extremo a extremo. El 4 de diciembre se incorporaron más pruebas y la configuración de cobertura.

El informe de cierre de Jira permite comparar la velocidad de ambos sprints. En la quinta iteración se finalizaron 19 tareas y se completaron 15 puntos de historia, un total de puntos igual al de la cuarta iteración, con una tarea más. Como se observa en la @fig-jira-burndown-s4, al llegar al fin planificado del 4 de diciembre quedaban 2,5 puntos pendientes y el trabajo registrado llegó a cero el 5 de diciembre.

![Trabajo pendiente del SPRINT 5 de Jira. La línea roja muestra los puntos pendientes y la marca vertical señala el fin planificado.](imagenes/burndown-sprint6-jira.png){#fig-jira-burndown-s4 width=100%}

## Comparativa entre ambos sprints

![Trabajo pendiente del SPRINT 4 de Jira. La línea roja muestra los puntos pendientes y la marca vertical señala el fin planificado.](imagenes/burndown-sprint4-jira.png){#fig-jira-burndown width=100%}

En la cuarta iteración se podía generar la lista y exportarla como texto. En la quinta se pudo llevar a la compra en PDF y actualizar la despensa al completar platos. En cocina guiada, el progreso que antes se recuperaba desde la lista de preparaciones pasó a estar disponible también desde Inicio. Ambos cambios reducen los pasos que debe dar una persona entre planificar, cocinar y volver a planificar.

## Dificultades y aspectos a mejorar

![SonarQube cloud - Cooked E06](imagenes/sonarqube-e06.png){#fig-jira-burndown width=100%}

**Permisos de ejecución en SonarQube Cloud.** El equipo carecía de los permisos necesarios para ejecutar el análisis desde GitHub Actions. El profesor tuvo que añadir los grupos de trabajo uno por uno en SonarQube Cloud. Tras incorporarlos, los equipos seguían sin disponer del permiso `Execute Analysis` necesario para enviar el análisis desde el flujo. En la ejecución del 3 de diciembre, el escáner localizó el proyecto, pero SonarQube rechazó la creación del análisis. [Registro de GitHub Actions](https://github.com/SyTW2627/E06_Cooked/actions/runs/47162407411).

El 5 de diciembre, el equipo comentó el trabajo de SonarQube en el archivo de CI para que las pruebas pudieran seguir ejecutándose mientras se resolvía el acceso. Se envió un correo al profesor para solicitar la corrección del permiso.


# Conclusiones y trabajo pendiente

La quinta iteración conectó funciones que el equipo había desarrollado por separado. Un usuario puede escoger una receta por afinidad y composición nutricional, organizar la compra y descontar de su despensa lo que ha utilizado. La batería de pruebas aportó evidencia sobre estos cambios y la integración de Coveralls añadió una vía para seguir la cobertura.

Jira recoge SCRUM-124 como finalizada. Para restablecer el análisis en la integración continua queda que se conceda el permiso `Execute Analysis` al equipo, se reactive el trabajo de SonarQube en GitHub Actions y se compruebe que una ejecución sobre `main` publica el resultado correctamente.