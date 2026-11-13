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

Los **objetivos** de esta iteración son:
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


![Lista de tareas del Sprint](imagenes/sprint-1-tareas.png){#fig-tareas-sprint width=100%}


El periodo documentado corresponde al sprint 1 del informe, denominado Sprint 2 en Jira, ya que el equipo comenzó allí la numeración en 1.

- **Fechas del sprint:** Del 30 de octubre al 6 de noviembre de 2026.
- **Unidad de estimación:** [días de trabajo estimados, considerando una jornada de referencia de 8 horas].

| Tarea de Jira | Trabajo previsto | Responsable | Estimación | Estado al cierre |
|---|---|---|---|---|
| SCRUM-18 | Diseñar el modelo de datos de recetas y usuarios | Ismael | 1 | Finalizado |
| SCRUM-71 | Crear la base de datos de recetas y usuarios | Ismael | 0.5 | Finalizado |
| SCRUM-77 | Incorporar restricciones CHECK, índices y triggers | Ismael | 0.5 | Finalizado |
| SCRUM-20 | Implementar la creación de recetas | Ismael | 1 | Finalizado |
| SCRUM-21 | Implementar la edición y eliminación de recetas | Ismael | 0.5 | Finalizado |
| SCRUM-24 | Implementar la visualización de recetas | Ismael | 0.5 | Finalizado |
| SCRUM-25 | Implementar reseñas y valoraciones de usuarios | Ismael | 0.5 | Finalizado |
| SCRUM-49 | Implementar la búsqueda y el filtrado de recetas | Ismael | 0.5 | Finalizado |
| SCRUM-38 | Implementar la barra de navegación y la estructura general | Gonzalo | 1 | Finalizado |
| SCRUM-73 | Desarrollar la pantalla de registro | Gonzalo | 1 | Finalizado |
| SCRUM-74 | Desarrollar la pantalla de login | Gonzalo | 1 | Finalizado |
| SCRUM-82 | Pantalla de login | Gonzalo | 1 | Finalizado |
| SCRUM-83 | Pantalla de registro | Gonzalo | 1 | Finalizado |
| SCRUM-72 | Diseñar la pantalla de usuario | Joel | 1 | Finalizado |
| SCRUM-8 | Implementar el registro de usuarios | Joel | 1 | Finalizado |
| SCRUM-12 | Implementar el inicio de sesión | Joel | 1 | Finalizado |
| SCRUM-17 | Implementar la autenticación mediante JWT | Joel | 1.5 | Finalizado |
| SCRUM-35 | Permitir modificar la información personal | Joel | 0.5 | Finalizado |

Hay diferencias entre los SCRUMS 72 y 82, así como los 73 y 83, pueden parecer que son lo mismo pero se hizo la división entre ello puesto que los 73 y 74 se refieren a las funcionalidades de las páginas, básicamente los archivos .ts, tanto el poder hacer el login como el registro desde el frontend, y por otro lado los 82 y 83, se refieren a lo puramente visual, escribiendo código en html y css.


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

Para implementar el modelo de datos (Domain Models) en Angular se han utilizado **interfaces TypeScript** que describen las estructuras con las que trabaja la aplicación, como los usuarios y las recetas. Estas permiten definir los campos y tipos esperados y comprobar su uso durante el desarrollo.

Se mantienen los nombres de los campos utilizados por la API para facilitar la correspondencia entre los datos recibidos y su uso en Angular. Por ejemplo, el modelo de una receta agrupa la información que PostgreSQL almacena en varias tablas: datos básicos, autor, ingredientes, pasos y categorías.

La aplicación separa las responsabilidades entre componentes, servicios y acceso a datos. En Angular, los componentes gestionan la interacción y presentan la información, mientras que los servicios se comunican con la API. En el backend, las rutas gestionan las peticiones y la validación de entrada, y los servicios realizan las consultas a PostgreSQL.

Un ejemplo de esta integración es la consulta del detalle de una receta. El componente solicita la información mediante un servicio Angular, la API recupera los datos relacionados de PostgreSQL y devuelve una respuesta que permite presentar la receta junto con su autor, ingredientes, pasos y categorías.

Se ha optado por esta organización porque permite separar responsabilidades y resulta suficiente para las funcionalidades desarrolladas en esta iteración.


# Desarrollo de funcionalidades y decisiones técnicas

## Funcionalidades implementadas

| Funcionalidad | Trabajo realizado y resultado | Responsable | Tarea de Jira |
|---|---|---|---|
| Registro de usuarios | Implementación del registro y almacenamiento de las contraseñas mediante Argon2id. | Joel | SCRUM-8 |
| Inicio de sesión | Comprobación de las credenciales a nivel API para permitir el acceso a una cuenta existente. | Joel | SCRUM-12 |
| Autenticación mediante JWT | Emisión de tokens y comprobación de su firma y caducidad mediante middleware para proteger las operaciones privadas de la API. | Joel | SCRUM-17 |
| Diseño pantalla de usuario | Diseño de la pantalla de perfil para presentar la información personal del usuario. | Joel | SCRUM-72 |
| Modificación de información personal | Implementación de la consulta y actualización de los datos personales desde el perfil. | Joel | SCRUM-35 |

### Usuarios y autenticación

Se implementaron el registro y el inicio de sesión para que cada usuario pudiera disponer de una cuenta propia. Durante el registro, el backend utiliza Argon2id para generar un hash de la contraseña antes de almacenarla en PostgreSQL. Este proceso incorpora una sal aleatoria, de modo que dos usuarios con la misma contraseña obtienen hashes diferentes. La contraseña original no se guarda en la base de datos.

![Pruebas registro ThunderClient](imagenes/sprint-1register-user.png){#fig-register-test width=100%}

Al iniciar sesión, el backend recupera el hash asociado a la cuenta y utiliza la función de verificación de la librería para comprobar la contraseña introducida. No se descifra el hash: se verifica si la contraseña corresponde al valor almacenado. Si las credenciales son correctas, se permite el inicio de sesión; en caso contrario, se rechaza.

Se eligió Argon2id porque permite ajustar el coste de memoria y procesamiento del cálculo, dificultando los intentos masivos de adivinar contraseñas si los hashes fueran obtenidos por un atacante.

![Pruebas Inicio Sesion ThunderClient](imagenes/sprint-1-login-test.png){#fig-login-test width=100%}

Pero claro, ¿Cómo se autentican a los usuarios en la plataforma? Una vez verificadas las credenciales, el backend genera un JSON Web Token (JWT) firmado y con un tiempo de caducidad, en nuestro caso establecimos 15 minutos `(15 × 60 × 1000 = 900 000 milisegundos = 900 segundos)`. El frontend envía este token en la cabecera Authorization, utilizando el formato **Bearer**, cuando realiza una petición a una operación protegida.

El middleware auth.middleware.js comprueba la firma y la caducidad del token para verificar su autenticidad y vigencia. Si la comprobación es correcta, identifica al usuario y permite continuar con la petición; si el token falta, es inválido o ha caducado, rechaza el acceso. Además, las operaciones que lo requieren comprueban los permisos del usuario sobre los datos solicitados.

![Obtener el usuario en ThunderClient](imagenes/sprint-1-get-usuario.png){#fig-get-user width=100%}


También se desarrolló la pantalla de perfil, desde la que el usuario puede consultar y modificar su información personal. Al guardar los cambios, el frontend envía una petición autenticada a la API. El backend identifica al usuario mediante el JWT validado, comprueba los datos recibidos y actualiza su cuenta en PostgreSQL.

La cuenta que se modifica se determina a partir de la sesión autenticada (por el JWT), evitando que el usuario pueda alterar el perfil de otra persona cambiando un identificador en la petición. Si la actualización se completa, la interfaz muestra los datos actualizados; si se produce un error de validación, se informa al usuario.

![Pagina del perfil de usuario ](imagenes/sprint-1-perfil_incial.png){#fig-perfil-page width=100%}

{{< pagebreak >}}

## Funcionalidades implementadas: base de datos, receta y reseñas

| Funcionalidad | Trabajo realizado y resultado | Responsable | Tarea de Jira |
|---|---|---|---|
| Modelo relacional de recetas y usuarios | Diseño de las entidades y sus relaciones: usuarios, recetas, pasos, ingredientes, categorías y reseñas. | Ismael | SCRUM-18 |
| Base de datos | Creación de tablas e inserción de datos de ejemplo | Ismael | SCRUM-71 |
| Restricciones, índices y triggers | Restricciones `CHECK`, índices y disparadores. | Ismael | SCRUM-77 |
| Creación de recetas | Endpoint que guarda la receta y todos sus datos en una transacción. | Ismael | SCRUM-20 |
| Edición y eliminación de recetas | Solo el autor puede editar o eliminar su receta. | Ismael | SCRUM-21 |
| Visualización de recetas | Endpoint que devuelve la receta con su autor, ingredientes, pasos y categorías. | Ismael | SCRUM-24 |
| Reseñas y valoraciones | Crear, actualizar, borrar y listar reseñas. | Ismael | SCRUM-25 |
| Búsqueda y filtrado | Listado de recetas (catalogo) y búsqueda por nombre, categoría y tiempo. | Ismael | SCRUM-49 |

### Modelo, restricciones y disparadores

A partir del modelo acordado con el equipo (@fig-modelo-datos), se tomaron las siguientes decisiones de diseño:

- Restricciones `CHECK`: rechaza los datos incoherentes. Se comprueba que las raciones sean mayores que 0, que el tiempo de preparación no sea negativo, que la valoración media esté entre 0 y 5, que el número de reseñas no sea negativo...
- Índices: Para acelerar las búsquedas de texto se añadieron índices de trigramas (`pg_trgm`) sobre el título de las recetas y el nombre de los ingredientes. También se indexaron las claves externas y los criterios con los que se ordenan y filtran los listados: el autor, el tiempo y la valoración de las recetas, y las reseñas de una receta ordenadas por fecha.
- Disparadores: cada vez que se inserta, edita o borra una reseña, un disparador recalcula la valoración media y el número de reseñas de su receta (@fig-trigger-valoracion).

![Disparador](imagenes/sprint-1-trigger-valoracion.PNG){#fig-trigger-valoracion width=60%}

### Gestión y consulta de recetas


Se implementó la gestión de las recetas en el backend como una API REST: crear, consultar, editar, eliminar, buscar y filtrar, además de las reseñas con sus valoraciones. Las operaciones que modifican datos exigen una sesión iniciada con un JWT válido, la identidad del autor se toma siempre del token, nunca del cuerpo de la petición, de modo que nadie puede publicar o editar a nombre de otra persona.

![Creación de una receta con sesión iniciada.](imagenes/sprint-1-post-receta.PNG){#fig-recetas-crear width=75%}

El catálogo de recetas se obtiene con `GET /api/recetas`, un endpoint público que devuelve las recetas por páginas. La petición indica la página y el número de recetas por página, la API responde con las recetas de esa página junto con el total de coincidencias.

![Petición GET /api/recetas](imagenes/sprint-1-get-catalogo.PNG){#fig-get-catalogo width=90%}
{{< pagebreak >}}

### Reseñas y valoraciones

Cada usuario con sesión iniciada puede valorar una receta con una puntuación de 1 a 5 y un comentario opcional, mediante `POST /api/recetas/:id/reseñas`. La base de datos garantiza una sola reseña por usuario y receta, así que si el usuario vuelve a reseñar la misma receta, la API actualiza su reseña en lugar de crear otra. 

El usuario se identifica a partir del token, no del cuerpo de la petición, y la media de la receta y su número de reseñas no los calcula la aplicación: los mantiene el disparador de la base de datos descrito en el apartado anterior.

![Petición POST de reseña](imagenes/sprint-1-post-resena.PNG){#fig-post-resena width=75%}

#### Alcance al cierre del sprint

Al cierre del sprint estaban implementadas las operaciones de recetas y reseñas en la API. Quedaban para los siguientes sprints: las reseñas en la interfaz, la creación de recetas desde la interfaz y el diseño definitivo de las pantallas de receta y catálogo.

{{< pagebreak >}}

## Funcionalidades implementadas: Interfaz y navegación

| Funcionalidad | Trabajo realizado y resultado | Responsable | Tarea de Jira |
|---|---|---|---|
| Implementar la barra de navegación y la estructura general | Desarrollo de una primera versión de la pantalla home así como la barra de navegación superior | Gonzalo | SCRUM-38 |
| Desarrollar la pantalla de registro | Hacer las funcionalidades que tiene que terner la pantalla para que un usuario pueda registrarse desde la web | Gonzalo | SCRUM-73 |
| Desarrollar la pantalla de login | Hacer las funcionaldades que tiene que terner la pantalla para que un usuario pueda iniciar sesión desde la web | Gonzalo | SCRUM-74 |
| Pantalla de login | Apartado visual de la pantalla de login | Gonzalo | SCRUM-82 |
| Pantalla de registro  | Apartado visual de la pantalla de registro | Gonzalo | SCRUM-83 |


### Interfaz y navegación

<!-- GONZALO: completar las filas correspondientes y describir las pantallas, navegación e integración realizadas durante el sprint. Aclarar la diferencia entre las tareas con títulos similares. -->

Esta primera imagen representa la pantalla principal de la aplicación que se encuentra el usuario una vez entra. En este punto es funcional en cuanto a la barra de navegación que te lleva a las diferentes páginas, así como los diferentes botones. En los próximos sprints se completará una vez se consiga implementar mas funciones.

![Pantalla home](imagenes/pantalla_home.png){#fig-pantalla-home width=100%}

Esta es la pantalla que le aparecerá al usuario una vez quiera iniciar sesión en la app de Cooked. Necesitará el correo electrónico con el que está registrado y la contraseña. Se puede ver que está el icono de Google puesto que a partir del siguiente sprint será posible iniciar sesión mediante la cuenta de Google, que es una función que puede hacer más sencillo el login para el usuari que lo prefiera.
Una vez se inicie la sesión será redirigido a la pantalla principal.

![Pantalla login](imagenes/pantalla_login.png){#fig-pantalla-login width=100%}

En la pantalla de registro el usuario deberá de introducir su nombre, el nombre de usuario, su correo electrónico y la contraseña, que deberá repetirla.

![Pantalla registro](imagenes/pantalla_registro.png){#fig-pantalla-registro width=100%}

## Tecnologías, librerías y decisiones relevantes

La aplicación utiliza Angular y TypeScript para la interfaz, Node.js con Express para la API y PostgreSQL como base de datos. El uso de interfaces permite describir las estructuras de datos del frontend, mientras que PostgreSQL facilita la persistencia de información relacionada y la aplicación de restricciones para mantener su integridad.

| Tecnología o decisión | Uso y motivo de elección |
|---|---|
| Interfaces TypeScript | Describir los modelos de datos y detectar incompatibilidades durante la compilación. |
| Separación entre componentes, servicios y consultas | Distribuir las responsabilidades y facilitar el mantenimiento y el trabajo en equipo. |
| PostgreSQL | Almacenar los datos relacionados y mantener su integridad mediante restricciones y claves externas. |
| `pg` | Conectar el backend con PostgreSQL y ejecutar consultas parametrizadas. |
| `argon2`, utilizando Argon2id | Generar y verificar los hashes de las contraseñas, evitando almacenarlas en texto plano. |
| `jsonwebtoken` | Generar y verificar los tokens JWT utilizados para autenticar las peticiones privadas de la API. |


# Verificación y resultados

Las funcionalidades de usuarios y autenticación se comprobaron mediante pruebas manuales de la API con `Thunder Client`, una extensión de Visual Studio Code que permite enviar peticiones HTTP e inspeccionar sus respuestas. Se probaron tanto operaciones con datos válidos como situaciones de error, para comprobar la validación de entradas y la protección de los datos personales.

{{< pagebreak >}}

| Comprobación | Resultado esperado | Resultado obtenido |
|---|---|---|
| Registro con datos válidos | Crear la cuenta sin devolver la contraseña ni su hash. | La cuenta se creó correctamente y la respuesta no incluyó la contraseña ni su hash. |
| Registro con correo ya utilizado | Rechazar la creación de una cuenta duplicada. | Se rechazó el registro y se informó de que el correo ya estaba utilizado. |
| Inicio de sesión con credenciales correctas | Permitir el acceso y devolver un JWT. | Se permitió el inicio de sesión y se devolvió un JWT. |
| Inicio de sesión con contraseña incorrecta | Rechazar el acceso. | Se rechazó el acceso y se mostró un mensaje de credenciales incorrectas. |
| Consulta del perfil con un token válido | Devolver los datos del usuario autenticado. | Se devolvieron correctamente los datos del usuario autenticado. |
| Acceso a una operación protegida sin token | Rechazar la petición. | Se rechazó la petición al no incluir un token de autenticación. |
| Acceso con un token inválido o caducado | Rechazar la petición. | Se rechazó la petición y se indicó que la sesión no era válida o había caducado. |
| Modificación del perfil con datos válidos | Actualizar la información de la cuenta y conservar los cambios al consultarla nuevamente. | Los datos se actualizaron y los cambios se conservaron al consultar nuevamente el perfil. |

Entre las diversas dificultades encontradas, destacamos:

- **Invalidación de sesiones al cambiar la contraseña:** detectamos que un JWT ya emitido podía seguir siendo válido hasta su caducidad, aunque el usuario cambiase su contraseña. Para solucionarlo, añadimos el campo `version_sesion` al usuario en PostgreSQL y al token. Al cambiar la contraseña, esta versión se incrementa y el middleware rechaza los tokens que contienen una versión anterior.

![Añadir version_sesion](imagenes/version_sesion_en_db.png){#fig-version-sesion width=100%}


- **Primera toma de contacto con Angular:** fue necesario familiarizarnos con los componentes, servicios y modelos, así como con la comunicación con la API. Consultamos documentación y realizamos pruebas progresivas para integrar las primeras funcionalidades.

- **Elección y utilización de Argon2id:** tuvimos que investigar cómo proteger las contraseñas y distinguir entre cifrado y hash. Tras consultar referencias, elegimos Argon2id y aprendimos a utilizar la librería `argon2` para generar los hashes durante el registro y verificar las contraseñas al iniciar sesión.

<!-- ISMAEL Y GONZALO: añadir las pruebas de recetas, interfaz e integración realizadas durante este sprint. -->
{{< pagebreak >}}
Por otro lado, las funcionalidades de recetas y reseñas se comprobaron mediante pruebas de la API mandando peticiones HTTP con Postman. Se probaron cuerpos de petición válidos y erroneos para afinar los mensajes de error.

| Comprobación | Resultado esperado | Resultado obtenido |
|---|---|---|
| Crear una receta con sesión y datos válidos | Guardar la receta con sus pasos, categorías e ingredientes y mostrarla en la ficha. | `201` con `{ "id": N }`. Se muestra JSON de la receta. |
| Crear una receta sin Bearer token | Rechazar la petición. | `401` {Sesión no válida o caducada. Inicia sesión.} |
| Crear una receta con datos inválidos | Rechazar la petición con un mensaje claro. | `400` {El título es obligatorio} No se creó ninguna receta. |
| Crear una receta con un ingrediente que no existe | Rechazar la petición sin dejar datos a medias. | `400` {El ingrediente "Dragón" no existe en el catálogo} |
| Consultar una receta existente, una inexistente y un identificador no numérico | Recibir codigo y mensajes pertinentes | `200`, `404` {Receta no encontrada} y `400` {id inválido} |
| Buscar por nombre,  categoría y por tiempo, con paginación | Devolver las recetas que cumplen los filtros y el total correcto. | `200` con `{ items, total, pagina, limite }` |
| Buscar con un parámetro inválido | Rechazar el parámetro inválido | `400` |
| Editar o eliminar una receta siendo su autor | Actualizar o eliminar la receta. | `200` con `{ "id": N }` La edición conservó las reseñas. `204` la eliminación borró sus datos asociados. |
| Editar o eliminar una receta ajena | Rechazar la operación. | `403` {Solo el autor puede editar/eliminar su receta} |
| Escribir una reseña, volver a escribirla y borrarla | Crear la reseña, actualizarla sin duplicarla y borrarla, con la media actualizada. | `200` al crearla/reescribirla. `204` al borrarla. La media de valoraciones cambia en cada paso.|

Dificultades en el desarrollo:

- **Guardar una receta en varias tablas sin dejar datos a medias:** una receta se reparte en cuatro tablas (receta, pasos, categorías e ingredientes), si el guardado fallaba a mitad quedaba una receta incompleta. Lo resolvimos con una transacción: se abre una conexión propia, se guarda todo y se confirma al final, o se deshace todo si algo falla.

- **Ingredientes nuevos al crear una receta:** se valoró crear automáticamente los ingredientes que no existían, pero se decidió que deben estar ya en el catálogo, para no llenarlo de variantes mal escritas, en el siguiente sprint se usará una API externa para comprobar si el ingrediente es válido.

# Análisis del rendimiento del sprint anterior

## Resultados del dashboard

- **Sprint analizado:** sprint 1 de la práctica, denominado Sprint 2 en Jira.
- **Periodo:** del 30 de octubre al 6 de noviembre de 2026.

Para analizar el rendimiento se consultó el informe histórico del sprint en Jira, utilizando principalmente la gráfica de estimaciones temporales, ya que fue el criterio empleado inicialmente por el equipo.

![Evolución de las estimaciones temporales del Sprint 1 en Jira.](imagenes/sprint-2-punto-de-tiempo.png){#fig-sprint1-tiempo width=100%}

La gráfica presenta aumentos y descensos durante el sprint y termina con un valor de cero. Su evolución no representa por sí sola las horas realmente trabajadas, ya que también intervienen las modificaciones de las estimaciones y del alcance.

El informe de cierre recoge 18 actividades completadas, relacionadas con el modelo de datos, la gestión y consulta de recetas, la autenticación, el perfil y la interfaz. No aparecen actividades incompletas ni completadas fuera del sprint.

![Estado de las actividades incompletas al cierre del sprint 1.](imagenes/sprint1-incompletas.png){#fig-sprint1-incompletas width=90%}

Estos resultados corresponden al alcance final del sprint.

## Dificultades y mejoras acordadas

La gráfica de puntos de historia permite observar la falta de estimaciones homogéneas durante este periodo, que motivó la revisión del criterio utilizado por el equipo.

![Evolución de los puntos de historia del Sprint 1 en Jira.](imagenes/sprint-1-puntos-historia.png){#fig-sprint1-historia width=100%}


- **Confusión en el criterio de estimación:** inicialmente utilizamos estimaciones temporales. Durante la elaboración del informe de la iteración 0 detectamos que habíamos confundido este criterio con los puntos de historia. Para el siguiente sprint comenzamos a utilizar puntos de historia como una medida relativa del esfuerzo, bajo el criterio comentado en clase 1 unidad = 8 horas de trabajo (como si fuera un horario laboral).

- **Limitación de los datos del dashboard:** el campo de puntos de historia no se utilizó de forma homogénea desde el inicio del sprint, por lo que su gráfica no permite valorar de forma consistente todo el trabajo realizado, de hecho se aprecia que en el momento de darse cuenta los miembros cambian la forma de trabajar y hay un repunte a lo bruto de las actividades registradas. Para este análisis se utilizan las estimaciones temporales y el informe de cierre. Como mejora, se acordó mantener un mismo criterio de estimación y completar las estimaciones antes de iniciar los siguientes sprints.

# Conclusiones y trabajo pendiente

Durante esta iteración se implementó el modelo de datos básico de Cooked y se avanzó en la conexión entre Angular, la API y PostgreSQL. Se alcanzó la meta principal del sprint: consultar el catálogo, buscar recetas por nombre y acceder a su ficha con ingredientes y pasos de preparación. También se desarrollaron el registro, el inicio de sesión, la autenticación mediante JWT y la consulta y modificación de la información personal.

La implementación del modelo de datos permitió establecer una base común para almacenar y utilizar la información de usuarios y recetas. Además, el trabajo realizado ayudó al equipo a familiarizarse con Angular y a resolver dificultades relacionadas con la protección de contraseñas y la invalidación de sesiones.

![Comparativa del Sprint-0 vs Sprint-1 - según puntos de actividad](imagenes/sprint-0-historia.png){#fig-sprint0-actividad width=100%}

La comparación con el sprint anterior muestra una evolución en nuestra forma de organizar y registrar el trabajo. En el sprint 0 agrupamos las actividades como subtareas de **SCRUM-65**. La gráfica de recuento reflejaba únicamente la tarea principal y la de puntos de historia no mostraba estimaciones, lo que limitaba el análisis del progreso.

![Comparativa del Sprint-0 vs Sprint-1 - según puntos de historia](imagenes/sprint-0-actividad.png){#fig-sprint0-historia width=100%}


En el sprint 1 distribuimos el trabajo en tareas independientes, con responsables y estimaciones, obteniendo un seguimiento más detallado. Sin embargo, todavía existía confusión entre las estimaciones temporales y los puntos de historia. Por este motivo, las gráficas permiten apreciar una mejora en la visibilidad del trabajo, pero no comparar directamente la productividad de ambos sprints.

Como mejora para los siguientes sprints, acordamos utilizar un criterio común de estimación mediante puntos de historia, concretar el alcance de las tareas y mantener actualizado su estado en Jira.

Los siguientes pasos consisten en completar el trabajo pendiente y continuar desarrollando las funcionalidades previstas en el backlog del proyecto, priorizándolas según las necesidades de la aplicación y la capacidad del equipo.

{{< pagebreak >}}

# Referencias

- Universidad de La Laguna. *Proyecto: iteración #1. Data Models*. Campus Virtual de Sistemas y Tecnología Web. [https://campusvirtual.ull.es/2627/ingenieriaytecnologia/mod/assign/view.php?id=12684].

- Equipo 6. *Cooked: repositorio del proyecto*. [https://github.com/SyTW2627/E06_Cooked]

- Equipo 6. *Tablero de planificación y dashboard del proyecto Cooked*. Jira. [https://ull-team-u2xf2v5r.atlassian.net/jira/software/projects/SCRUM/boards/1/reports/burnup].

- Angular. *Documentación oficial: servicios e inyección de dependencias*. [https://angular.dev/essentials/dependency-injection]

- TypeScript. *Object Types*. [https://www.typescriptlang.org/docs/handbook/2/objects.html]

- Express. *Utilización de middleware*. [https://expressjs.com/es/guide/using-middleware.html]

- PostgreSQL. *Documentación oficial*. [https://www.postgresql.org/docs/]

- node-postgres. *Queries*. [https://node-postgres.com/features/queries]

- node-argon2. *Documentación de la librería argon2 para Node.js*. [https://github.com/ranisalt/node-argon2]

- Auth0. *node-jsonwebtoken: documentación de la librería*. [https://github.com/auth0/node-jsonwebtoken]

- Thunder Client. *Documentación oficial*. [https://docs.thunderclient.com/]
