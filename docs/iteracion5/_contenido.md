# Introducción y objetivos de la iteración

Al cierre de la cuarta iteración, Cooked ya permitía elegir una receta, planificarla y seguir sus pasos. En la quinta iteración, del 27 de noviembre al 4 de diciembre de 2026, el equipo conectó esos recorridos. Desde Inicio se puede retomar una preparación pendiente o consultar el planificador. Cuando se completa una comida planificada, la aplicación puede descontar los ingredientes utilizados de la despensa. También se incorporaron la descarga de la compra en PDF, las notificaciones y los filtros nutricionales.

Este informe toma como referencia los cambios integrados en la rama principal hasta la revisión del 4 de diciembre. Las solicitudes de integración enlazadas permiten consultar el código y las pruebas de cada entrega. [Historial del periodo](https://github.com/SyTW2627/E06_Cooked/compare/e3b9114...f10fec6).

# Análisis, diseño y planificación

## Funcionalidades seleccionadas y objetivo del sprint

El trabajo abordó tres necesidades de uso. La primera era facilitar el regreso a una actividad empezada, como cocinar o planificar la semana. La segunda era aprovechar la información que Cooked ya conocía, desde las existencias en la despensa hasta la composición nutricional de las recetas. La tercera era comprobar los efectos de estos cambios mediante pruebas, cobertura y análisis de calidad.

## Organización del equipo y sprint backlog

La tabla relaciona las tareas identificables en Git con sus entregas. La asignación se basa en la autoría de los cambios. El cierre de Jira permitirá completar las estimaciones y comprobar el alcance acordado.

| Integrante | Tareas y entregas |
|:---|:---|
| Joel Francisco Escobar Socas | Compartir recetas y renovar la sesión (SCRUM-115), retomar la última preparación desde Inicio (SCRUM-118), revisar la cocina guiada e incorporar ingredientes canarios (SCRUM-128) y configurar SonarQube Cloud (SCRUM-124). |
| Gonzalo Barroso González | Acceso al planificador desde Inicio (SCRUM-117), descarga de la compra en PDF (SCRUM-135), descuento de ingredientes al completar platos (SCRUM-122), mejoras de búsqueda (SCRUM-132) y ampliación de pruebas (SCRUM-123). |
| Ismael Acosta Febles | Indicador de afinidad (SCRUM-116), filtros nutricionales (SCRUM-120), notificaciones (SCRUM-134), mejoras visuales de despensa y catálogo (SCRUM-133) e informes de cobertura (SCRUM-126). |

# Flujo de CI/CD

## Test unitarios

GitHub Actions ejecuta las pruebas unitarias del backend y del frontend. Cada componente genera un informe de cobertura en formato LCOV que el flujo envía a Coveralls. [Configuración del flujo al cierre](https://github.com/SyTW2627/E06_Cooked/blob/f10fec6/.github/workflows/ci.yml).

## Test end to end

Cuando pasan las pruebas unitarias, el siguiente trabajo prepara PostgreSQL, carga el esquema y los datos de prueba, arranca el backend y ejecuta Playwright en Chromium.

En la rama principal, el análisis de SonarQube Cloud se ejecuta después de estas pruebas. Durante la revisión, el equipo fijó la acción del escáner al identificador completo del commit correspondiente a la versión utilizada. [Integración de SonarQube Cloud](https://github.com/SyTW2627/E06_Cooked/pull/104).

# Evolución del modelo de datos

## Cambios realizados en esta iteración

| Cambio en PostgreSQL | Uso en Cooked |
|:---|:---|
| Campo `completado` en `menu_plato`, con valor inicial falso | Distingue las comidas pendientes de las realizadas y permite identificar los platos que quedan por descontar de la despensa. |
| Tabla `notificaciones_vistas`, con una fila por usuario y una marca temporal | Conserva hasta qué momento el usuario ha consultado sus avisos. |
| Datos de gofio, papas y piña de millo en el catálogo | Permiten registrar recetas canarias con ingredientes identificables y con sus valores nutricionales por 100 g. |

## Integración con las funcionalidades existentes

El registro de un plato completado pertenece al menú del usuario. La receta original sigue disponible para otras personas y para futuras planificaciones. En las notificaciones, el servicio consulta las reseñas, amistades y recetas compartidas, y usa la fecha de última consulta para distinguir los avisos recientes. [Cambios del planificador](https://github.com/SyTW2627/E06_Cooked/pull/103) · [Implementación de notificaciones](https://github.com/SyTW2627/E06_Cooked/pull/100).

# Desarrollo de funcionalidades y decisiones técnicas

En «Recomiéndame» se incorporaron filtros de proteínas, hidratos y grasas. Esto permite, por ejemplo, pedir recetas que alcancen un mínimo de proteína y consultar la afinidad de cada propuesta. El catálogo incorporó mejoras en el buscador y en la presentación de las tarjetas. [Indicador de afinidad](https://github.com/SyTW2627/E06_Cooked/pull/96) · [Filtros nutricionales](https://github.com/SyTW2627/E06_Cooked/pull/101) · [Buscador](https://github.com/SyTW2627/E06_Cooked/pull/107).

El flujo social permite compartir una receta con un amigo y consultar los avisos desde la campana de navegación. De este modo, el destinatario tiene un punto de entrada para descubrir la receta compartida cuando vuelve a la aplicación. [Compartir recetas](https://github.com/SyTW2627/E06_Cooked/pull/94) · [Campana de notificaciones](https://github.com/SyTW2627/E06_Cooked/pull/100).

## Despensa inteligente

Al marcar una comida del menú como completada, Cooked agrupa los ingredientes que requiere y descuenta las cantidades disponibles en la despensa. Así, las existencias que se consultan al planificar la siguiente compra reflejan lo que se ha cocinado. [Actualización de la despensa](https://github.com/SyTW2627/E06_Cooked/pull/103).

## Planificador y lista de la compra

El planificador ganó una tarjeta en Inicio y permite completar un plato o una semana. La lista de la compra se puede descargar en PDF, una mejora pendiente desde la iteración anterior. [Planificador en Inicio](https://github.com/SyTW2627/E06_Cooked/pull/98) · [Lista de la compra en PDF](https://github.com/SyTW2627/E06_Cooked/pull/97).

## Cocina guiada y temporizadores

El rediseño reorganizó la lista de pasos, las imágenes y los controles del temporizador para facilitar su consulta durante la preparación. Para la demostración también se incorporaron gofio, papas y piña de millo al catálogo. [Cambios de cocina guiada](https://github.com/SyTW2627/E06_Cooked/pull/102).

## Recuperación de preparaciones e historial

Si una persona deja una elaboración a medias, la tarjeta de Inicio le permite retomar la última preparación pendiente. Esta mejora aprovecha el progreso que ya se guardaba en la cuarta iteración y acorta el recorrido para continuar cocinando. [Preparación pendiente en Inicio](https://github.com/SyTW2627/E06_Cooked/pull/95).

# Verificación y resultados

## Pruebas automatizadas incorporadas

Se añadieron pruebas para los filtros nutricionales, las notificaciones y el servicio del planificador. La siguiente tabla recoge las comprobaciones observadas durante la iteración.

| Comprobación | Resultado observado |
|:---|:---|
| Pruebas unitarias en la ejecución de GitHub Actions del 3 de diciembre | Pasaron 795 pruebas del backend y 239 del frontend, 1.034 en total. |
| Pruebas de extremo a extremo en la misma ejecución | El trabajo de Playwright terminó correctamente. |
| Análisis de SonarQube Cloud | La puerta de calidad de la solicitud de integración figuró como aprobada. El escáner ejecutado por GitHub Actions sobre la rama principal terminó con un error de autorización al crear el análisis. |
| Cobertura | El flujo quedó configurado para publicar los informes de backend y frontend. No se dispone de un porcentaje de cobertura verificado para el cierre. |

Los recuentos corresponden a la ejecución enlazada. El 4 de diciembre se integraron más pruebas, entre ellas las del servicio del planificador. Por ese motivo, la cifra de 1.034 documenta una revisión concreta de la aplicación. [Ejecución de GitHub Actions](https://github.com/SyTW2627/E06_Cooked/actions/runs/47162407411) · [Ampliación de pruebas](https://github.com/SyTW2627/E06_Cooked/pull/111).

# Análisis del rendimiento y comparación con el sprint anterior

## Resultados del dashboard

En la cuarta iteración, el equipo cerró 18 tareas y completó 15 puntos de historia. Para la quinta se ha podido reconstruir la secuencia de entregas en Git. Entre el 29 de noviembre y el 1 de diciembre se integraron el intercambio de recetas, la preparación pendiente en Inicio y el indicador de afinidad. El 2 y el 3 de diciembre se integraron las mejoras del planificador, las notificaciones, los filtros nutricionales y el análisis de calidad. El 4 de diciembre se incorporaron más pruebas y la configuración de cobertura.

Para comparar la velocidad de ambos sprints falta el informe de cierre de Jira de esta quinta iteración. Con él se podrán incorporar el burndown, los puntos comprometidos y completados, y los cambios de alcance. Las fechas de integración por sí solas no permiten calcular esos indicadores.

## Comparativa entre ambos sprints

En la cuarta iteración se podía generar la lista y exportarla como texto. En la quinta se pudo llevar a la compra en PDF y actualizar la despensa al completar platos. En cocina guiada, el progreso que antes se recuperaba desde la lista de preparaciones pasó a estar disponible también desde Inicio. Ambos cambios reducen los pasos que debe dar una persona entre planificar, cocinar y volver a planificar.

## Dificultades y aspectos a mejorar

El escáner de GitHub Actions llegó a localizar el proyecto en SonarQube, pero recibió un error de autorización al intentar crear el análisis. Queda por comprobar el permiso de ejecución del token sobre ese proyecto. Para el seguimiento del sprint también conviene conservar el burndown junto al listado de tareas al cerrar Jira.

# Conclusiones y trabajo pendiente

La quinta iteración conectó funciones que el equipo había desarrollado por separado. Un usuario puede escoger una receta por afinidad y composición nutricional, organizar la compra y descontar de su despensa lo que ha utilizado. La batería de pruebas aportó evidencia sobre estos cambios y la integración de Coveralls añadió una vía para seguir la cobertura.

Al cierre documentado queda por verificar una ejecución satisfactoria del escáner de GitHub Actions en la rama principal tras revisar sus permisos. Para completar la evaluación del sprint, queda incorporar el cierre de Jira y contrastar con él las tareas y estimaciones del equipo.
