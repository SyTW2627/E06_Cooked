# Introducción y objetivos de la iteración
Cooked es una aplicación web de recetas y planificación alimentaria
desarrollada mediante Angular en el frontend, Node.js con Express en el
backend y PostgreSQL para la persistencia de los datos.

Durante la segunda iteración de Cooked, del 6 al 13 de noviembre
de 2026, continuamos desarrollando las funcionalidades básicas
de la aplicación antes de abordar el sistema recomendador.

En la iteración anterior se implementó el modelo de datos inicial y se
desarrollaron las primeras funcionalidades de usuarios y recetas. Entre
ellas se encontraban el registro, el inicio de sesión mediante correo y
contraseña, la autenticación mediante JWT y la consulta y modificación
de la información personal.

Siguiendo el objetivo de la práctica, ampliamos la gestión de
usuarios y el control de sesión a partir del registro y del
inicio de sesión con JWT implementados en la iteración anterior.
También avanzamos en las pantallas, las reseñas, la gestión de
imágenes y las funcionalidades sociales.

Esta iteración corresponde al SPRINT 3 de Jira. El informe recoge
la planificación del equipo, el trabajo realizado, su verificación
y el análisis del rendimiento del sprint anterior.


# Análisis, diseño y planificación

## Funcionalidades seleccionadas y objetivo del sprint

Antes de comenzar, el equipo definió en Jira la meta de completar
las funcionalidades básicas previas al sistema recomendador, es decir, cubrir tanto la visualización, las pantallas, las reseñas, la gestión de imágenes y funcionalidades sociales.

Dentro de este alcance, la gestión de usuarios se centró en mejorar
el acceso y el control de sesión, incorporar la autenticación con
Google y la recuperación de contraseña, y ampliar el perfil con
las recetas publicadas y las reseñas propias.

## Organización del equipo y sprint backlog

Mantuvimos la organización por áreas de la iteración anterior:

- Joel Francisco Escobar Socas: usuarios, perfil y control de sesión.
- Ismael Acosta Febles: recetas y base de datos.
- Gonzalo Barroso González: interfaz y navegación.

El sprint se desarrolló del 6 al 13 de noviembre de 2026 y se
registró como SPRINT 3 en Jira. Las tareas se estimaron mediante puntos de historia. Siguiendo
el criterio comentado en clase, el equipo utilizó como referencia
un punto por jornada laboral de ocho horas.

El informe de Jira recoge 23 actividades completadas, que suman
15 puntos de historia según las estimaciones finales: 5 puntos
por integrante. Estos valores representan estimaciones del trabajo,
no un registro de las horas realmente dedicadas.

| Tarea | Trabajo realizado | Responsable | Puntos de historia | Estado al cierre |
|---|---|---|---|---|
| SCRUM-28 | Panel social | Joel | 1 | Finalizado |
| SCRUM-15 | Definir acceso público y privado | Joel | 0,25 | Finalizado |
| SCRUM-16 | Modificar el almacenamiento de imágenes en la base de datos | Joel | 0,25 | Finalizado |
| SCRUM-29 | Definir y gestionar los estados de las recetas | Joel | 0,5 | Finalizado |
| SCRUM-30 | Gestionar recetas pendientes, en preparación y finalizadas | Joel | 1 | Finalizado |
| SCRUM-36 | Consultar recetas publicadas | Joel | 0,5 | Finalizado |
| SCRUM-37 | Consultar reseñas publicadas | Joel | 1 | Finalizado |
| SCRUM-31 | Estadísticas básicas del perfil | Joel | 0,5 | Finalizado |
| SCRUM-84 | Formulario para añadir recetas | Ismael | 1 | Finalizado |
| SCRUM-85 | Añadir y visualizar reseñas de recetas | Ismael | 0,5 | Finalizado |
| SCRUM-86 | Visualizar ingredientes y preparación | Ismael | 0,5 | Finalizado |
| SCRUM-87 | Paginación del catálogo de recetas | Ismael | 0,5 | Finalizado |
| SCRUM-88 | Visualización de recetas | Ismael | 0,5 | Finalizado |
| SCRUM-94 | API para registrar ingredientes | Ismael | 1 | Finalizado |
| SCRUM-95 | Cálculo de calorías mediante una API externa | Ismael | 1 | Finalizado |
| SCRUM-90 | Recuperación de contraseña por correo | Gonzalo | 1 | Finalizado |
| SCRUM-89 | Autenticación con Google | Gonzalo | 1 | Finalizado |
| SCRUM-39 | Crear estilos y componentes compartidos | Gonzalo | 0,5 | Finalizado |
| SCRUM-40 | Adaptar la estructura al móvil | Gonzalo | 0,5 | Finalizado |
| SCRUM-41 | Unificar mensajes de carga, error y ausencia de resultados | Gonzalo | 0,5 | Finalizado |
| SCRUM-91 | Barra de búsqueda de la pantalla inicial | Gonzalo | 0,5 | Finalizado |
| SCRUM-92 | Receta por defecto del día y botón para verla | Gonzalo | 0,5 | Finalizado |
| SCRUM-93 | Crear las rutas del resto de páginas | Gonzalo | 0,5 | Finalizado |



![Tabla de actividades completadas en JIRA](imagenes/actividades_sprint2_completadas.png){#fig-actividades-completadas width=100%}

Durante el sprint se modificó el alcance: el 7 de noviembre se
incorporó SCRUM-31, correspondiente a las estadísticas básicas del
perfil, y el 12 de noviembre se retiró SCRUM-32, correspondiente
a notificaciones, debido a que se tiene que replantear el alcance de la misma tarea. También se ajustaron algunas estimaciones,
incluida SCRUM-37, que pasó de 0,5 a 1 punto, debido a que se empleo mas tiempo del originalmente pensado.

Por tanto, los resultados corresponden al alcance final del sprint,
que tuvo cambios respecto a la planificación inicial.

{{< pagebreak >}}

# Evolución del modelo de datos

## Cambios realizados en esta iteración

En esta iteración ampliamos el modelo inicial para incorporar las
funcionalidades sociales, las listas personales de recetas y el
almacenamiento de imágenes entre los diversos objetivos propuestos para cubrir este sprint.

| Elemento | Funcionalidad |
|---|---|
| `amistades` | Registrar las solicitudes de amistad entre usuarios y su estado. |
| `recetas_compartidas` | Registrar las recetas enviadas entre usuarios, identificando al emisor, al receptor y la receta compartida. |
| `recetas_guardadas` | Relacionar cada usuario con sus recetas guardadas y registrar su estado: pendiente, en preparación o finalizada. |
| `Imágenes en usuarios y recetas` | Incorporar campos binarios para almacenar las imágenes en PostgreSQL. |
| `ingredientes` (campos nutricionales) | Guardar los valores nutricionales de cada ingrediente, obtenidos con una API externa. |
| `recetas_nutricion` | Guardar el valor nutricional calculado de la receta. |

[AÑADIR AQUI LAS PARTES QUE HICIERON USTEDES]

La tabla `recetas_guardadas` utiliza la combinación de usuario y
receta como clave primaria, evitando que una misma receta aparezca
duplicada en las listas de un usuario. Cambiar su estado actualiza
esa relación existente.

Las estadísticas básicas del perfil se obtienen mediante consultas
sobre las recetas publicadas, las amistades aceptadas y las reseñas
del usuario, sin crear una tabla adicional para almacenar esos
recuentos.

La información nutricional de cada receta no la introduce el usuario, se calcula a partir de los ingredientes que contiene una receta. La información nutricional de cada ingrediente se obtiene usando una API externa.

## Integración con las funcionalidades de la aplicación

Estos cambios permiten que el perfil reúna información personal,
actividad y funcionalidades sociales. Desde él, el usuario puede
consultar sus estadísticas, gestionar sus listas de recetas y
utilizar el panel social.

Para consultar las recetas publicadas y las reseñas propias se
reutilizan las relaciones existentes entre usuarios, recetas y
reseñas. Las operaciones privadas identifican al usuario mediante
su sesión autenticada.

{{< pagebreak >}}

# Desarrollo de funcionalidades y decisiones técnicas

## Funcionalidades implementadas: usuarios y perfil

- **Acceso público y privado**: Se redefinió el dominio de la plataforma web diferenciando el acceso
de los visitantes del de los usuarios con sesión iniciada.
El catálogo y el detalle de las recetas pueden consultarse públicamente, mientras que el perfil
y las operaciones personales requieren autenticación. Todo esto se hizo con la definición de un `guard` que basicamente comprueba la sesión antes de
permitir el acceso a las páginas privadas. Si no es válida, dirige
al usuario al login y conserva la dirección solicitada mediante
el parámetro `returnUrl`.

![Pantalla principal donde se ve lo necesario](imagenes/pagina_principal_sprint-2.png){#fig-alcance width=100%}

- **Almacenamiento de imágenes:** Se incorporó el almacenamiento
  binario de imágenes de usuarios y recetas en PostgreSQL mediante
  campos `BYTEA`. Anteriormente se guardaban referencias mediante
  URL a archivos locales, lo que dificultaba su disponibilidad desde
  otros equipos. El backend permite recuperarlas mediante una URL
  utilizada por el frontend.

- **Panel social:** Se incorporó un panel para gestionar las
  solicitudes de amistad y las amistades del usuario, así como
  compartir recetas entre usuarios. Las recetas compartidas se almacenan en PostgreSQL,
  relacionando a los usuarios implicados. Las operaciones requieren
  una sesión válida y el backend comprueba que el usuario tenga
  permiso para realizarlas.


- **Listas y estados de recetas:** Se permitió guardar recetas
  en listas personales y clasificarlas como pendientes, en
  preparación o finalizadas. El usuario puede cambiar su estado,
  manteniendo una única relación entre su cuenta y cada receta. Para mantener esta relación la información se almacena en `recetas_guardadas`, manteniendo
  una única relación entre cada usuario y receta para evitar
  duplicados y conservar los cambios entre sesiones


- **Estadísticas básicas del perfil:** Se incorporaron los recuentos
  de recetas publicadas, amistades aceptadas y reseñas realizadas.
  Estos datos se obtienen mediante consultas SQL a las tablas existentes,
  sin almacenarlos en una tabla adicional, y permiten mostrar un
  resumen de la actividad del usuario.

![Visualización actual del perfil de un usuario - Pantalla de lista de recetas.](imagenes/pantalla_lista_recetas.png){#fig-lista-recetas-user width=80%}



- **Recetas publicadas:** Se añadió al perfil un enlace para consultar
  las recetas creadas por el usuario. Este acceso reutiliza el catálogo
  y aplica un filtro por autor, evitando crear una pantalla independiente
  para mostrar las publicaciones propias.

- **Reseñas publicadas:** Se incorporó un listado paginado de las
  reseñas del usuario, mostrando la receta, la puntuación, el comentario
  y la fecha. Cada entrada permite acceder a la receta correspondiente
  para consultar la reseña en su contexto.


![Visualización actual del perfil de un usuario - Pantalla del panel social.](imagenes/Pantalla_panel_social.png){#fig-pantalla-social width=80%}


## Funcionalidades implementadas: recetas y reseñas

<!-- Ismael: completar. -->
- **Catálogo y visualización de recetas:** El catálogo se pagina y admite búsqueda por
  texto y filtros. La ficha detallada de cada receta muestra los
  ingredientes con sus cantidades, los pasos de preparación y los valores nutricionales.

  ![Visualización de la ficha de una receta.](imagenes/ficha-receta_ejemplo.PNG){#fig-ficha-receta width=100%}


- **Formulario de recetas:** Permite crear una receta con título, descripción, imagen,
  raciones, tiempo, categorías, ingredientes con su cantidad y unidad, y los pasos. El
  backend se encarga de guardar todos los datos en una sola transacción.

  ![Formulario "Crear receta".](imagenes/formulario-receta.PNG){#fig-formulario-receta width=75%}

- **Reseñas:** Cada usuario puede puntuar una receta y añadir un comentario. Las reseñas se listan en la ficha y la valoración media de la
  receta se actualiza automáticamente (recarga la página automáticamente para que sea visible la nueva valoración media que calcula un trigger en la base de datos).
  
  ![Reseñas.](imagenes/resenas-pantalla.PNG){#fig-reseñas-pantalla width=75%}

- **API de ingredientes:** Al añadir un ingrediente que no esté en la base de datos, el backend sigue un flujo de dos servicios externos
  encadenados: 
  1. Traduce el nombre del español al inglés con una API de DeepL.
  2. Manda una petición a la API de USDA.
  
  De los resultados que devuelve USDA se filtra el que corresponde al ingrediente solicitado y se guardan sus valores nutricionales junto al ingrediente. Esta búsqueda sirve además para validar que el ingrediente tiene sentido: si USDA no encuentra ningún resultado, se rechaza con un
  error y no se añade en la base de datos.

  ![Reseñas.](imagenes/peticiones-filtradas.jpeg){#fig-resultado-peticion width=30%}


- **Cálculo nutricional:** Al crear una receta se calculan sus valores a partir
  de los ingredientes y las cantidades. Se guarda la información por ración en la tabla de la receta. Si un
  ingrediente no existe se rechaza la petición (400), y si el servicio externo no
  responde se devuelve un error de servicio no disponible (503).

## Funcionalidades implementadas: interfaz y navegación

- **Autenticación con Google:** Se incorporó otra forma de iniciar sesión, con la cuanta de Google del usuario, así no hace lafta que introduzca contraseña.

![Visualización actual del login - Pantalla de login.](imagenes/InicioGoogle.png){#fig-pantalla-Google width=100%}

- **Recuperación de contraseña por correo:** Cuando en la pantalla anterior un usuario le da a "¿Olvidaste tu contraseña?" le lleva a una página para proporcionar su correo y se le manda el enlace que le lleva a restablecer la contraseña. De momento el enlace para restablerla sale en la terminal del backend.

![Visualización actual de recuperar contraseña.](imagenes/recuperar_password.png){#fig-pantalla-recuperar width=100%}

![Visualización actual de restablecer contraseña.](imagenes/restablecer.png){#fig-pantalla-restablecer width=100%}

- **Crear estilos y componentes compartidos:** Algunos elementos que vamos a tener en diferentes pantallas se han agrupado en una carpeta de componentes, para que no se tengasn que hacer desde cero cada vez, des esta forma hacemos que la ejecución del proyecto sea más eficiente.

![Componentes creados.](imagenes/componentes.png){#fig-distintos--componentes width=100%}

- **Adaptar la estructura al móvil:** Se ha adaptado las diferentes páginas para ser usadas correctamente con diferentes resoluciones de pantalla mediante la estructura responsive.

![Visualización de diseño responsive en home.](imagenes/responsive.png){#fig-ejemplo-responsive width=100%}

- **Unificar los mensajes de carga, error y ausencia de resultados:** Esta tarea ha conssistido básicamente en revisar el código hecho hasta ahora e ir viendo que todo esá adecuado, que se indican errores cuando hace falta, sue los resultados que se devuelven son los correctos y que los mensajes son los adecuados.

- **Barra de búsqueda de la pantalla inicial:** Se hizo funcional la barra de búsqueda, donde el usuario puede buscar una receta por nombre. Si hay uan coincidencia lleva al usuario a la ficha de la receta para que la consulte, y si hay varias lleva a la página de recetas y saldrán las diferentes recetas que haya con nombres parecidos, para que ahí el usuario elija cuál quiere.

![Visualización de home.](imagenes/home.png){#fig-pantalla-home width=100%}


- **Receta por defecto del día y botón para verla:** En la página de inicio que se ve en la imagen de arriba se puede ver como hay una sección en la que se presenta una "Receta del día", donde a partir del sprint siguiente una vez esté implementado el algoritmo recomendador, se la mostrará al usuario una receta destacada en base a sus preferencias. De momento lo que se ha hecho es poner una receta estática, de modo que implementar el algoritmo ahí pueda ser de una forma sencilla puesto que ya tenemos la estructura.

- **Crear las rutas del resto de páginas:** Consiste en crear y asegurarse de que todos los botones que deben de llevar a alguna página lo hagan. Se crearon todas las ṕaginas en las que consistirá el proyecto y se conectaron todas en el frontend, aunque algunas de ellas no estén funcionales de momento, pero de esta forma tenemos una mayor perspectiva del proyecto. 


# Verificación y resultados

Las funcionalidades de usuarios y perfil se comprobaron mediante
peticiones a la API con `ThunderClient` y pruebas manuales desde la interfaz. Se revisaron
el acceso según la sesión, la persistencia de los cambios y la
información mostrada en el perfil.

| Comprobación | Resultado esperado | Resultado obtenido |
|---|---|---|
| Acceder al perfil sin sesión | Redirigir al login conservando la dirección solicitada. | Se redirigió al login conservando la ruta del perfil en `returnUrl`. |
| Actualizar el avatar | Guardar la imagen y mostrarla al volver a consultar el perfil. | La imagen se guardó y se mostró al consultar nuevamente el perfil. |
| Enviar y responder solicitudes de amistad | Actualizar la solicitud y mostrar la amistad cuando se acepta. | Las solicitudes se enviaron y respondieron; al aceptarlas, la amistad apareció en el panel. |
| Compartir una receta | Mostrar la receta compartida al destinatario. | La receta compartida apareció en el panel del destinatario. |
| Guardar una receta y cambiar su estado | Mostrarla en la lista correspondiente y conservar el cambio. | La receta apareció en la lista seleccionada y conservó el estado al volver a consultarla. |
| Consultar estadísticas | Mostrar los recuentos correspondientes a la actividad del usuario. | Se mostraron los recuentos de recetas publicadas, amistades aceptadas y reseñas. |
| Consultar recetas publicadas | Abrir el catálogo filtrado por el autor. | El enlace abrió el catálogo con el filtro del usuario correspondiente. |
| Consultar reseñas propias | Mostrar las reseñas del usuario y permitir acceder a la receta. | Se mostraron las reseñas propias y los enlaces permitieron abrir las recetas correspondientes. |
| Autenticación con Google | El usuario puede entrar con la cuenta de Google. |Se comprobó a través del botón en la página login que nos podemos autenticar correctamente, luego en la sección de perfil se comprueba que se pone la foto de la cuenta de Google, así como el nombre, y un nombre usuario. |
| Recuperación de contraseña por correo | El usuario obtiene un enlace para cambiar la contraseña. | El usuario accede a un enlace proporcionado para poder cambiar su contraseña. |
| Crear estilos y componentes compartidos | Podemos tener componentes compartidos para usar en distintas páginas. | Los componentes aparecen correctamente en las páginas donde se los usa. |
| Adaptar la estructura al móvil | Se ve bien la página en distintos formatos. | Se comprueba que cambiando el tamaño de las páginas la estructura responsive funciona adecuadamente. |
| Unificar mensajes de carga, error y ausencia de resultados | Cualquier función tiene los mensajes adecuados. | Se comprobó el código hecho hasta la fecha verificando que los mensajes estén correctamente y no faltase alguno. |
| Barra de búsqueda de la pantalla inicial | El componente de barra de búsqueda le da al usuario la o las recetas que quiere buscar, si solo hay una coincidencia te lleva a la ficha de la receta, si hay varias lleva a /recetas y salen todas las coincidencias. | Se comprobó usando palabras que pueden estar o no en distintas recetas para ver los resultados correctos. |
| Receta por defecto del día y botón para verla | Se ve correctamente la receta del día con sus datos | Se comprueba cambiando el id de la receta para asegurarse que para cualquiera se ven correcto los datos, de esa forma nos aseguramos que uando el algoritmo recomendador esté implementado el resultado será el adecuado. |
| Crear las rutas del resto de páginas | Se puede navegar a todas las páginas que se pretenden tener. | Desde el inicio podemos navegar a cualquier página aunque algunas no estén implementadas en este momento. |



Las funcionalidades de recetas se comprobaron mediante peticiones a la API usando POSTMAN y pruebas
manuales desde la interfaz. Se revisaron la creación y la consulta de recetas, las
reseñas, el registro de ingredientes y el cálculo nutricional.

| Comprobación | Resultado esperado | Resultado obtenido |
|---|---|---|
| Formulario de receta: crear una receta | Guardarla y mostrarla en el catálogo con sus datos. | La receta se guardó y apareció en el catálogo con sus ingredientes y pasos. |
| Paginar y filtrar el catálogo | Mostrar solo las recetas del filtro y cambiar de página. | Los filtros y la paginación devolvieron las recetas esperadas. |
| Cambiar las raciones en la ficha de receta | Recalcular las cantidades de los ingredientes. (sin cambiar la nutrición) | Las cantidades se ajustaron al número de raciones. |
| Valorar una receta | Guardar la reseña y actualizar la media. | La reseña se guardó y la valoración media de la receta se actualizó tras recargar la página. |
| Formulario receta: ingrediente nuevo | Guardarlo con sus valores nutricionales. | El ingrediente se registró con sus valores nutricionales. |
| Formulario receta: ingrediente existente | No crear un duplicado. | No se creó un duplicado ni recalculó su nutrición. |
| Formulario receta: calcular la nutrición de una receta | Guardar los valores en la receta. | Los valores se calcularon y se mostraron en la ficha. |

Las funcionalidades para la interfaz se probaron usando la app para las cosas de interfaz, y mediante Postman como también como si fuésemos usuarios se probó la nueva forma de autenticación o el recuperar contraseña.

| Comprobación | Resultado esperado | Resultado obtenido |
|---|---|---|
| Autenticación con Google | El usuario puede entrar con la cuenta de Google. |Se comprobó a través del botón en la página login que nos podemos autenticar correctamente, luego en la sección de perfil se comprueba que se pone la foto de la cuenta de Google, así como el nombre, y un nombre usuario. |
| Recuperación de contraseña por correo | El usuario obtiene un enlace para cambiar la contraseña. | El usuario accede a un enlace proporcionado para poder cambiar su contraseña. |
| Crear estilos y componentes compartidos | Podemos tener componentes compartidos para usar en distintas páginas. | Los componentes aparecen correctamente en las páginas donde se los usa. |
| Adaptar la estructura al móvil | Se ve bien la página en distintos formatos. | Se comprueba que cambiando el tamaño de las páginas la estructura responsive funciona adecuadamente. |
| Unificar mensajes de carga, error y ausencia de resultados | Cualquier función tiene los mensajes adecuados. | Se comprobó el código hecho hasta la fecha verificando que los mensajes estén correctamente y no faltase alguno. |
| Barra de búsqueda de la pantalla inicial | El componente de barra de búsqueda le da al usuario la o las recetas que quiere buscar, si solo hay una coincidencia te lleva a la ficha de la receta, si hay varias lleva a /recetas y salen todas las coincidencias. | Se comprobó usando palabras que pueden estar o no en distintas recetas para ver los resultados correctos. |
| Receta por defecto del día y botón para verla | Se ve correctamente la receta del día con sus datos | Se comprueba cambiando el id de la receta para asegurarse que para cualquiera se ven correcto los datos, de esa forma nos aseguramos que uando el algoritmo recomendador esté implementado el resultado será el adecuado. |
| Crear las rutas del resto de páginas | Se puede navegar a todas las páginas que se pretenden tener. | Desde el inicio podemos navegar a cualquier página aunque algunas no estén implementadas en este momento. |


# Análisis del rendimiento y comparación con el sprint anterior

## Resultados del dashboard

El sprint 1 de la práctica, denominado SPRINT 2 en Jira, recoge
18 actividades completadas. Se centró en el modelo de datos inicial,
las operaciones básicas de recetas y reseñas, el registro, el inicio
de sesión y las primeras pantallas.

El sprint 2 de la práctica, denominado SPRINT 3 en Jira, recoge
23 actividades completadas, con una estimación final de 15 puntos
de historia. Durante esta iteración se ampliaron el perfil, las
funcionalidades sociales, las listas personales, la gestión de
imágenes y la integración de recetas e interfaz.

## Comparativa entre ambos sprints

![Burndown del sprint 1 de la práctica.](imagenes/sprint-1-burndown.png){#fig-burndown-sprint1 width=100%}

![Burndown del sprint 2 de la práctica.](imagenes/sprint-2-burndown.png){#fig-burndown-sprint2 width=100%}

En el sprint 1 existía confusión entre las estimaciones temporales
y los puntos de historia. En el sprint 2 se utilizó el campo de
puntos de historia, lo que permitió disponer de un seguimiento
más homogéneo del trabajo pendiente.

La gráfica del sprint 2 comienza con 15 puntos pendientes y alcanza
el valor cero antes del cierre. La reducción se produce de forma
escalonada y se concentra especialmente en la segunda mitad de la
semana.

Durante el sprint se incorporaron las estadísticas del perfil,
se retiró la tarea de notificaciones y se modificaron algunas
estimaciones. Por ello, alcanzar cero puntos pendientes corresponde
al alcance final del sprint, que difiere de la planificación inicial.

El aumento de 18 a 23 actividades completadas muestra que se cerraron
más tareas, pero no permite afirmar por sí solo que aumentara la
productividad: las tareas tienen distinto alcance.

## Dificultades encontradas y aspectos a mejorar

Durante esta iteración encontramos las siguientes dificultades:

- **Servicios externos y nombres de ingredientes:** el cálculo
  nutricional depende de dos APIs externas encadenadas. Primero se traduce el nombre
  del ingrediente del español al inglés con DeepL y después se busca el resultado en la
  base de datos nutricional de USDA para obtener sus valores. Esto hace que el cálculo dependa de que el nombre del ingrediente coincida con
  el que la API externa conozca, por lo que tuvimos especial cuidado con evitar duplicados por nombre y sobre todo en filtrar los resultados de la consulta para quedarnos con el que realmente corresponde al ingrediente solicitado. 

- **Disponibilidad de las imágenes:** las referencias a archivos
  locales dificultaban su visualización desde otros equipos.
  Se resolvió almacenando el contenido binario en PostgreSQL
  y recuperándolo mediante el backend.

- **Estimaciones iniciales:** algunas tareas necesitaron más
  dedicación de la prevista. Por ejemplo, SCRUM-37 pasó de
  0,5 a 1 punto de historia.

- **Definición del alcance:** la tarea de notificaciones se retiró
  del sprint para replantear su contenido. También se incorporaron
  las estadísticas básicas del perfil una vez iniciado el sprint.

A partir de estas dificultades, identificamos las siguientes mejoras:

- Definir con mayor precisión qué incluye cada tarea y qué condiciones
  debe cumplir para considerarse terminada.
- Revisar las estimaciones y las dependencias antes de iniciar el sprint.
- Registrar el motivo de los cambios de alcance para interpretar
  correctamente las gráficas.
- Comprobar las funcionalidades desde distintos equipos, especialmente
  cuando intervienen imágenes, servicios externos o configuración local.
- Mantener actualizadas las tareas y reunir las evidencias durante
  el desarrollo para facilitar la elaboración del informe.

# Conclusiones y trabajo pendiente

![Grafica del tiempo del Sprint 2](imagenes/tiempo_sprint_2.png){#fig-tiempo-sprint2 width=100%}


Durante esta iteración ampliamos las funcionalidades básicas de
Cooked, conectando el perfil con la actividad del usuario mediante
amistades, recetas compartidas, listas personales, estadísticas
y consultas de publicaciones propias.

El cierre de Jira recoge 23 actividades completadas y 15 puntos
de historia según el alcance final. La comparación con la iteración
anterior muestra una mejora en el seguimiento, aunque todavía
debemos concretar mejor las tareas y sus estimaciones antes de
comenzar cada sprint.

Como trabajo pendiente queda replantear las notificaciones y
continuar con el sistema recomendador, apoyándonos en las
funcionalidades desarrolladas.