# Introducción y objetivos de la iteración

Del 20 al 27 de noviembre de 2026, el equipo E06 incorporó a Cooked la despensa inteligente, el planificador con lista de la compra y el modo de cocina guiada. Estas tres funcionalidades daban continuidad al trabajo pendiente identificado al cierre de la iteración anterior. Una vez elegida una receta, el usuario podía consultar qué ingredientes tenía, organizar la compra y seguir la elaboración hasta terminarla.

Este informe corresponde al **Sprint 4 de la práctica**, denominado **SPRINT 5 en Jira**. El sprint anterior, del 13 al 20 de noviembre, se dedicó al recomendador, su integración en la interfaz, la edición de recetas y las pruebas. En esta iteración también se incorporaron pruebas de extremo a extremo de recetas y reseñas y se trabajó en la integración continua.

# Análisis, diseño y planificación

## Funcionalidades seleccionadas y objetivo del sprint

La meta registrada en Jira fue «Hacer planificador, mi despensa y cocina guiada». El equipo la dividió en tres recorridos:

- **Despensa inteligente.** Registrar los ingredientes disponibles con sus cantidades y unidades, identificar recetas que los aprovechan y calcular qué falta para poder cocinarlas.
- **Planificador y lista de la compra.** Organizar un menú de varios días, consultar propuestas y convertir los ingredientes pendientes en una lista editable durante la compra.
- **Cocina guiada.** Iniciar una preparación para un número de raciones, seguir sus instrucciones, utilizar los temporizadores y recuperar el progreso si se interrumpe la elaboración.

## Organización del equipo y sprint backlog

Cada integrante asumió el diseño de datos de su módulo y su desarrollo funcional. Las tres tablas recogen el backlog al cierre del sprint. Las **18 tareas** figuran como finalizadas y suman **15 puntos de historia**, cinco por integrante. Los puntos representan la estimación acordada por el equipo, que se basó en la organización propuesta por el profesor.

**Joel Francisco Escobar Socas · Cocina guiada**

| Tarea | Trabajo realizado | Puntos |
|:---|:---|---:|
| SCRUM-79 | Diseñar el modelo de datos de cocina guiada | 0,5 |
| SCRUM-56 | Iniciar una preparación y ajustar las raciones | 1 |
| SCRUM-57 | Seguir los pasos de una receta | 1 |
| SCRUM-58 | Utilizar temporizadores | 1 |
| SCRUM-59 | Guardar y recuperar el progreso | 1 |
| SCRUM-60 | Finalizar una preparación y registrarla en el historial | 0,5 |

**Ismael Acosta Febles · Despensa inteligente y pruebas**

| Tarea | Trabajo realizado | Puntos |
|:---|:---|---:|
| SCRUM-78 | Diseñar el modelo de datos de la despensa inteligente | 0,5 |
| SCRUM-52 | Consultar y gestionar los ingredientes disponibles | 1 |
| SCRUM-53 | Gestionar cantidades y unidades compatibles | 1 |
| SCRUM-54 | Identificar recetas que aprovechan la despensa | 1 |
| SCRUM-55 | Mostrar los ingredientes y las cantidades que faltan | 1 |
| SCRUM-113 | Incorporar pruebas de extremo a extremo de recetas y reseñas | 0,5 |

**Gonzalo Barroso González · Planificador, lista de la compra e integración continua**

| Tarea | Trabajo realizado | Puntos |
|:---|:---|---:|
| SCRUM-80 | Diseñar el modelo de datos del planificador y la lista de la compra | 0,5 |
| SCRUM-61 | Crear y editar un menú de varios días | 1 |
| SCRUM-62 | Obtener propuestas de comidas | 1 |
| SCRUM-63 | Generar la lista de ingredientes pendientes | 1 |
| SCRUM-64 | Editar la lista y marcar productos comprados | 1 |
| SCRUM-114 | Configurar el flujo de CI/CD | 0,5 |

![Actividades finalizadas del Sprint 4 de la práctica (SPRINT 5 de Jira).](imagenes/tareas-sprint4.png){#fig-cierre-sprint4 width=100%}

# Flujo de CI/CD

Para implementar la integración continua del proyecto Cooked se ha utilizado GitHub Actions, configurando un flujo de trabajo (CI) que se ejecuta automáticamente cada vez que se realiza un push al repositorio.

El flujo de trabajo se divide en dos trabajos principales, que se ejecutan de forma secuencial para comprobar que el código funciona correctamente antes de dar por válida una modificación.

## Test unitarios

El primer trabajo, denominado tests-unitarios, se encarga de ejecutar las pruebas unitarias del backend y del frontend.

Para ello, se prepara un entorno Ubuntu (ubuntu-latest) y se configura Node.js 22. También se habilita la caché de npm para agilizar la instalación de dependencias en futuras ejecuciones.

A continuación, se instalan las dependencias de cada parte del proyecto mediante npm ci y se ejecutan sus respectivas pruebas:

- Backend: se utiliza Vitest para ejecutar las pruebas unitarias.

- Frontend: se utiliza igualmente Vitest, ejecutando las pruebas sin modo interactivo (--no-watch).

De esta manera, se comprueba de forma independiente que las funcionalidades del backend y del frontend funcionan correctamente.

## Test end to end

El segundo trabajo, denominado tests-e2e, depende de que el trabajo anterior haya finalizado correctamente, mediante la propiedad needs: tests-unitarios.

Su objetivo es comprobar que los distintos componentes de la aplicación funcionan correctamente de forma conjunta, simulando las interacciones que realizaría un usuario real.

Para ello, se configura un servicio de PostgreSQL 18 dentro del propio entorno de ejecución de GitHub Actions. Se crea una base de datos de pruebas independiente (cooked_test) y se inicializa utilizando los archivos schema.sql y seed.sql, que contienen respectivamente la estructura de la base de datos y los datos iniciales necesarios.

Posteriormente, se instalan las dependencias del backend y del frontend. También se genera un archivo .env con las variables de entorno necesarias para ejecutar la aplicación durante las pruebas, incluyendo los parámetros de conexión a la base de datos y la configuración de autenticación.

Una vez preparada la base de datos, se inicia el servidor del backend en segundo plano y se comprueba que está disponible antes de continuar. Después, se instalan los navegadores necesarios de Playwright y se ejecutan las pruebas end-to-end utilizando Chromium.

Finalmente, independientemente de si las pruebas terminan correctamente o fallan, se muestra el registro de ejecución del backend. Esto facilita la identificación de posibles errores durante la integración.

# Evolución del modelo de datos

## Cambios realizados en esta iteración

| Módulo | Información que se conserva | Uso en la aplicación |
|:---|:---|:---|
| Despensa | Ingredientes disponibles por usuario, cantidades y unidades | Comparar existencias con los ingredientes de una receta. |
| Planificador y lista de la compra | Comidas previstas por día y productos de la lista con su estado de compra | Editar un menú y consultar qué queda por comprar. |
| Cocina guiada | Receta de origen, raciones, ingredientes, pasos y progreso de cada preparación | Retomar una elaboración en el punto guardado y consultar su resultado. |

En cocina guiada, una receta del catálogo puede dar lugar a distintas preparaciones. Cada preparación pertenece a una cuenta y guarda sus propias raciones, sus pasos y su estado. De este modo, dos personas pueden cocinar la misma receta y avanzar a ritmos distintos.

## Integración con las funcionalidades existentes

Los tres módulos reutilizan las recetas y los ingredientes del catálogo. La despensa compara las cantidades que exige la receta con las existencias del usuario. El planificador organiza las comidas por días y reúne los ingredientes pendientes. Al iniciar la cocina guiada desde la ficha de una receta, se crea una preparación con una copia de sus ingredientes y pasos.

Esta separación también permite ajustar las raciones de una preparación concreta. El cambio actualiza las cantidades que consulta la persona que está cocinando y conserva la receta disponible para el resto de usuarios.

# Desarrollo de funcionalidades y decisiones técnicas

## Despensa inteligente

### Modelo de datos

Se creó una nueva tabla en la base de datos para guardar la información necesaria de la despensa de cada usuario.

![Ejemplo de la base de datos de la sección Mi despensa.](imagenes/BD-despensa.png){#fig-bd-despensa width=80%}

### Cantidades y unidades compatibles

Una receta puede pedir 500 **g** de un ingrediente, mientras que el usuario tiene registrado en su despensa 1 **kg** del mismo ingrediente. Por esta razón, se creó un módulo de unidades (g, kg, ml, l, cda, cdta y unidad) que realiza conversiones únicamente entre unidades de la misma familia.

Además, también es capaz de estimar el peso de una unidad de ingrediente gracias a la comunicación con la API externa explicada en informes anteriores.

### Gestión de la despensa

Una API permite consultar, añadir, modificar y eliminar ingredientes, validando la cantidad y la unidad. La página **«Mi despensa»** ofrece estas acciones con un diseño que sigue el boceto del anteproyecto.

Queda pendiente incorporar una opción para generar una lista de los ingredientes que faltan para una receta en formato PDF.

![Página «Mi despensa» con los ingredientes del usuario y las recetas que los aprovechan.](imagenes/mi-despensa.PNG){#fig-mi-despensa width=90%}

### Recetas que aprovechan la despensa

Un servicio calcula, para cada receta y número de raciones, qué ingredientes están cubiertos, cuáles lo están parcialmente y cuáles faltan, utilizando las conversiones del módulo de unidades.

Posteriormente, ordena las recetas en función del aprovechamiento de los ingredientes disponibles en la despensa. Este servicio es independiente del sistema recomendador.

### Ingredientes y cantidades que faltan

En la ficha de las recetas, cada ingrediente aparece como **En tu despensa** (verde), **Te faltan 60 g** (naranja) o sin etiqueta. Estas cantidades se recalculan en función del número de raciones.

![Ficha de receta con los ingredientes disponibles o faltantes.](imagenes/ficha-despensa.png){#fig-ficha-despensa width=25%}

## Planificador y lista de la compra

El usuario puede crear un menú de varios días, consultar propuestas de comidas y modificar la selección. A partir del menú puede generar una lista de ingredientes pendientes. Durante la compra puede editar sus elementos y marcar los productos que ya ha adquirido. Así se conserva la distinción entre lo que se ha previsto cocinar y lo que todavía hay que comprar.

### Modelo de datos
Se han creado tres tablas: la primera es la tabla de menú, que representa un planificador de comidas para un usuario específico, la segunda la tabla de menú_plato, que representa la relación entre un menú y los platos (recetas) que se servirán en días específicos y franjas horarias y por último la tabla de lista_compra, que representa los ingredientes necesarios para un menú específico, junto con la cantidad y unidad de medida.

### Funcionemiento del planificador

![Vista de la página del planificador](imagenes/planificador.png){#fig-planificador width=100%}

El planificador tiene diferentes formas de añadir recetas:

- La primera es la forma manual en la que el usuario va a una casilla vacía, pincha en ella y se le abre una ventana donde le salen recetas variadas y una barra de búsqueda por si quiere encontrar una en concreto.

![Ventana seleccionar menú](imagenes/ventana-menu.png){#fig-ventana-menu width=100%}

- Hay dos opciones en el planificador, una que está por defecto que es que abajo se le recomienden al usuario recetas en base a sus gustos, usando el algoritmo recomendador y la segunda es que se le recomiende en base a lo que tiene en la despensa, para cambiarlo sólo hay que darle al botón de "Priorizar mi despensa".

-Las funciones anteriores permiten que el usuario ponga las recetas una a una desde el menú en a parte inferior, o si quiere puede usar el botón de sugerir menú. Este funciona para los dos modos, y se encarga de completar todos los hueos disconibles en el planificador, ya sea con recetas recomendadas en base a gustos o en base a la disponibilidad de ingredientes en despensa.

### Lista de la compra

Otra función que tiene el planificador es la lista de la compra, situada a ala derecha, que se encarga de recoger todos los ingredientes que usan las recetas puestas en el planificador. El usuario puede generarla cuando quiera, y tiene en cuenta en número de personas, así como una opción de nuevo de usar o no la despensa, que si está activada descuenta los ingredientes que ya se tienen y sólo muestra en la lista los que hace falta.

Una vez generada la lista el usuario tiene las opciones de tachar ingredientes marcando una casilla o de editar las cantidades manualmente si lo desea.

También tiene un a opción para descargar la lista, que se mejorará en el siguiente sprint para que le de una lista al usuario con la temática de la aplicación en formato PDF, de momento es un archivo .txt.

## Cocina guiada y temporizadores

Desde la ficha de la receta, la acción «Cocinar esta receta» inicia una preparación para las raciones elegidas. La pantalla reúne las cantidades ajustadas, la lista de pasos y la instrucción activa. Al pulsar «Completar paso y continuar», la aplicación registra el avance y presenta la siguiente instrucción.

![Preparación de una tortilla de espinacas para dos raciones. El primer paso figura como completado y el segundo contiene la instrucción actual.](imagenes/pasos-cocina-guiada.png){#fig-pasos width=100%}

Los pasos con una duración definida incorporan un temporizador. Al iniciarlo, el servidor conserva la hora prevista de finalización. La interfaz calcula el tiempo restante a partir de esa referencia, de modo que puede recuperar la cuenta al volver a la pestaña. Al pausar se guardan los segundos restantes y al reanudar se calcula una nueva hora de fin. Completar el paso sigue siendo una acción del usuario.

## Recuperación de preparaciones e historial

«Mis preparaciones pendientes» permite continuar una preparación en curso o pausada. Al retomarla se recuperan las raciones, el paso actual y los pasos completados. Cuando termina la elaboración, el usuario puede finalizarla y consultarla en el historial. Si decide abandonarla, el historial recoge ese estado junto con el progreso alcanzado.

En la comprobación realizada, la cuenta de prueba conservaba **Papas arrugadas** pendiente, con dos raciones y uno de tres pasos completados. En la misma cuenta, **Tortilla de espinacas** aparecía finalizada, con sus dos pasos completados.

![Preparación pendiente de papas arrugadas e historial de la tortilla finalizada en la misma cuenta.](imagenes/pendientes-e-historial.png){#fig-historial width=100%}

# Verificación y resultados

## Pruebas automatizadas incorporadas

La tarea **SCRUM-113** incorporó pruebas de extremo a extremo para recetas y reseñas. La tarea **SCRUM-114** configuró el flujo de integración continua en GitHub Actions. El flujo ejecuta primero las pruebas unitarias del backend y del frontend. Si ambas terminan correctamente, ejecuta las pruebas de extremo a extremo con Playwright en Chromium y una base de datos PostgreSQL de prueba.

La implementación de las pruebas de extremo a extremo se encuentra documentada en el [Pull Request asociado a SCRUM-113](https://github.com/SyTW2627/E06_Cooked/pull/87), donde se recogen los cambios realizados para verificar el funcionamiento de las recetas y las reseñas.

En la comprobación del **25 de noviembre**, durante el desarrollo de la pausa y la reanudación, pasaron las **713 pruebas de backend** disponibles en aquella revisión y se completó la compilación del frontend. Este recuento corresponde a esa ejecución intermedia. Las capturas de cocina guiada documentan además dos estados observados en la aplicación: una receta en curso y otra finalizada.

# Análisis del rendimiento y comparación con el sprint anterior

## Resultados del dashboard

El gráfico de trabajo pendiente (*burndown chart*) del SPRINT 5 de Jira muestra la evolución del trabajo durante el periodo comprendido entre el 20 y el 27 de noviembre de 2026.

Al comienzo del sprint se observa un incremento de 10 a 15 puntos de historia, debido a la asignación de estimaciones a seis tareas relacionadas con el modo de cocina guiada. Este cambio se realizó el mismo día de inicio del sprint y queda reflejado en el registro de cambios del alcance de Jira.

Los primeros descensos en el trabajo pendiente se producen el 22 de noviembre. A partir de ese momento, los puntos de historia disminuyen progresivamente, aunque se observan periodos en los que no se registra la finalización de tareas. La mayor reducción del trabajo pendiente se concentra en los últimos días de la iteración.

Aunque la evolución del trabajo se mantiene por encima de la línea guía durante prácticamente todo el periodo, el equipo consigue completar la totalidad de las tareas antes del cierre del sprint, alcanzando los cero puntos pendientes.

![Gráfico de trabajo pendiente del Sprint 4 de la práctica.](imagenes/burndown-sprint4.png){#fig-burndown-actual width=100%}

Los resultados finales obtenidos en Jira son los siguientes:

- Puntos de historia inicialmente estimados: 10.
- Incremento de la estimación: 5 puntos.
- Puntos de historia completados: 15.
- Tareas finalizadas: 18.
- Tareas incompletas: 0.
- Tareas completadas fuera del sprint: 0.
- Porcentaje de cumplimiento: 100 %.

## Comparativa entre ambos sprints

| Indicador | Sprint 3 de la práctica | Sprint 4 de la práctica |
|:---|:---|:---|
| Denominación en Jira | SPRINT 4 | SPRINT 5 |
| Periodo de noviembre de 2026 | Del 13 al 20 | Del 20 al 27 |
| Tareas finalizadas | 18 | 18 |
| Puntos completados | 15 | 15 |
| Puntos por integrante | 5 | 5 |
| Primer descenso observado | 16 de noviembre | 22 de noviembre |
| Foco funcional | Recomendador y edición de recetas | Despensa, planificador y cocina guiada |

![Gráfico de trabajo pendiente del Sprint 3 de la práctica.](imagenes/burndown-iteracion3.png){#fig-burndown-previo width=100%}

En comparación con la iteración anterior, el equipo ha mantenido el mismo volumen de trabajo, completando 18 tareas y 15 puntos de historia en ambos sprints.

En el Sprint 4 se observa un comienzo más temprano en la finalización de tareas respecto al inicio de la iteración. Sin embargo, una parte importante del trabajo se completa durante los últimos días del sprint.

A pesar de las diferencias en la distribución temporal de los cierres, ambos sprints presentan la misma velocidad en términos de puntos de historia completados, manteniendo un volumen de trabajo estimado estable y cumpliendo los objetivos establecidos.

## Dificultades y aspectos a mejorar

### Dificultades en Planificador

La principal dificultad fue generar la lista de la compra a partir de un menú semanal: un mismo ingrediente puede aparecer en varias recetas y con unidades distintas, por lo que hubo que agrupar las líneas por ingrediente y unidad y recalcular las cantidades según el número de personas.

Como aspecto a mejorar, regenerar la lista elimina las líneas añadidas a mano o desde la despensa.

### Dificultades en Despensa

La mayor dificultad fue comparar la despensa con las recetas, porque las cantidades usan unidades distintas. Se creó un módulo que convierte solo dentro de una misma familia (g/kg, ml/l, cucharadas). 

Otra dificultad fue la conversión entre unidades a gramos, la api externa que usamos para extraer el valor nutricional tiene un campo en el que estima el peso por unidad, por lo que lo aprovechamos en la despensa.

Como mejora queda poder añadir una receta recomendada por "Mi Despensa" a la lista de la compra.

### Dificultades en cocina guiada

Una de las principales dificultades técnicas de esta iteración ha sido la gestión del estado de las preparaciones en el modo de cocina guiada, especialmente en lo relativo a los temporizadores y a la recuperación del progreso.

Para garantizar la coherencia entre el frontend y el backend, fue necesario implementar mecanismos de persistencia que permitieran conservar el estado de los pasos y los temporizadores ante situaciones como la pausa, la reanudación, la recarga de la página o la interrupción de una preparación.

Asimismo, se detectó una advertencia durante la compilación del frontend relacionada con el tamaño del bundle de Angular. Aunque no impidió completar la compilación, se considera un aspecto a optimizar en futuras iteraciones.

### Aspectos a mejorar en la gestión del sprint

Uno de los aspectos a mejorar es la estimación inicial de las tareas, ya que el incremento de cinco puntos de historia al comienzo del sprint genera una diferencia entre la planificación inicial y el trabajo finalmente estimado.

Para futuras iteraciones, se propone completar la estimación de todas las tareas antes de iniciar el sprint, de manera que la línea guía represente de forma más precisa el trabajo previsto.

Asimismo, sería conveniente distribuir la finalización y validación de las tareas de manera más uniforme a lo largo del sprint, evitando concentrar una parte importante del trabajo en los últimos días y disponiendo de un mayor margen para detectar y resolver posibles incidencias.

# Conclusiones y trabajo pendiente

Durante la cuarta iteración se han completado las funcionalidades correspondientes a la despensa inteligente, el planificador de comidas, la lista de la compra y el modo de cocina guiada.

Estas funcionalidades permiten al usuario gestionar los ingredientes disponibles, identificar recetas que aprovechen su despensa, planificar las comidas, generar listas de la compra y realizar preparaciones mediante instrucciones guiadas, temporizadores y mecanismos de guardado y recuperación del progreso.

El sprint ha concluido satisfactoriamente, con un total de **18 tareas finalizadas y 15 puntos de historia completados**, sin tareas pendientes ni actividades completadas fuera del periodo establecido.

Con la finalización de esta iteración, se dispone de un primer prototipo funcional de Cooked, que integra las principales funcionalidades desarrolladas hasta el momento.

De cara a la siguiente iteración, queda pendiente incorporar un acceso desde la pantalla de inicio a la última preparación pendiente, revisar el diseño visual de la pantalla de cocina guiada respecto al anteproyecto, incorporar la generación de una lista de ingredientes faltantes en formato PDF y continuar mejorando la integración y calidad de las funcionalidades implementadas.