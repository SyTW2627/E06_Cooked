
<!-- Plantilla de contenido para el informe de la iteración 1 de Cooked.
Reemplaza los marcadores [COMPLETAR] y elimina las instrucciones antes de entregar.
Este archivo no incluye YAML ni portada: reutiliza la configuración de tu proyecto Quarto.
Las imágenes están comentadas para que no falle la generación mientras no existan.
-->

# Introducción y objetivos

Cooked es una aplicación web orientada a personas que viven solas o en familia, estudiantes y profesionales con poco tiempo, aficionados a la cocina y personas interesadas en la composición de lo que comen. El proyecto se desarrolla en equipo utilizando Angular en el frontend, Node.js con Express en el backend y PostgreSQL para la persistencia de los datos.

Esta primera iteración tiene como objetivo definir e implementar un modelo de datos básico e integrarlo con las primeras funcionalidades de la aplicación.

| Dato | Información |
|---|---|
| Asignatura | Sistemas y Tecnología Web |
| Equipo e integrantes | Equipo 6: Gonzalo Barroso González, Ismael Acosta Febles y Joel Francisco Escobar Socas |
| Periodo documentado | [COMPLETAR] |
| Sprint actual | [COMPLETAR] |
| Sprint anterior analizado | [COMPLETAR] |
| Repositorio | <https://github.com/SyTW2627/E06_Cooked> |
| Rama y commit de referencia | [COMPLETAR: versión exacta del informe] |

Los objetivos concretos de esta iteración son:

- [COMPLETAR: definir las entidades y sus relaciones].
- [COMPLETAR: implementar los modelos y su uso mediante servicios].
- [COMPLETAR: implementar y verificar las funcionalidades seleccionadas].
- Documentar la planificación actual y analizar el rendimiento del sprint anterior.

# Análisis y diseño

## Necesidades y funcionalidades seleccionadas

<!-- [COMPLETAR: explicar brevemente qué necesidades se identificaron, cómo se priorizaron y qué funcionalidades se eligieron para esta iteración. Relacionarlas con las tareas de Jira.] -->


| Necesidad | Funcionalidad propuesta | Tarea de Jira |
|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

## Entidades del dominio

<!-- Ajustar esta tabla al modelo real de la versión documentada. -->

| Entidad | Responsabilidad | Datos principales |
|---|---|---|
| Usuario | Representar una cuenta y su perfil | [COMPLETAR] |
| Receta | Representar una preparación culinaria, su autor y datos nutricionales | Título, descripción, imagen, raciones, tiempo, dificultad, valoración media, número de reseñas y autor |
| Paso de receta | Describir la preparación de forma ordenada | Número de paso y texto, pertenece a una receta |
| Ingrediente | Representar un ingrediente reutilizable por todas las recetas | Nombre (único sin distinguir mayúsculas) |
| Categoría | Clasificar las recetas | Nombre |
| Reseña | Registrar una valoración y un comentario | Puntuación de 1 a 5, comentario opcional, usuario y receta |
| Amistad | Representar una solicitud o una amistad aceptada | [COMPLETAR] |
| Receta compartida | Registrar el envío de una receta entre usuarios | [COMPLETAR] |

## Relaciones y modelo de persistencia

<!--[COMPLETAR: explicar las relaciones y cardinalidades principales. Distinguir las tablas intermedias de las entidades principales e indicar las claves externas relevantes.]-->

- **Usuario – Receta (1:N).** Una receta tiene un autor, pero la clave `autor_id` admite `NULL` y se define con `ON DELETE SET NULL`: si se elimina la cuenta, la receta sobrevive sin autor.
- **Receta – Paso (1:N).** Los pasos dependen de la receta y su número es único dentro de ella.
- **Usuario – Reseña – Receta.** Una reseña pertenece a un usuario y a una receta, y una restricción única sobre la pareja (usuario, receta) garantiza como máximo una reseña por persona y receta.

Entidades con tablas intermedias:

- **Receta – Categoría (N:M)** mediante la tabla intermedia `receta_categorias`, con clave primaria compuesta.
- **Receta – Ingrediente (N:M)** mediante `receta_ingredientes`, que además guarda la cantidad y la unidad con la que cada receta usa el ingrediente.



![Diagrama de entidades y relaciones de Cooked.](imagenes/modelo-relacional-COOKED.jpeg){#fig-modelo-datos width=65%}


## Decisiones de diseño

| Decisión | Justificación | Consecuencia o limitación |
|---|---|---|
| Interfaces TypeScript para describir datos | Describen la forma exacta de lo que devuelve la API y permiten que el compilador detecte nombres de campo erróneos, no añaden código en ejecución, simplicidad | No existen durante la ejecución ni validan por sí solas los datos recibidos |
| Separación de componentes, servicios y acceso a datos | En el frontend, el componente atiende la pantalla y el servicio habla con la API. En el backend, la ruta valida la petición y el servicio contiene las consultas. Cada pieza con su resposabilidad | Parte de la validación se repite entre capas, número de ficheros |
| PostgreSQL como almacenamiento persistente | Los datos son relacionales y se aprovechan del uso de restricciones, claves externas, disparadores... | [COMPLETAR] |
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

# Implementación del modelo de datos

## Organización del código

| Ubicación | Responsabilidad | Ejemplo de archivo |
|---|---|---|
| `frontend/src/app/models/` | Definir estructuras y tipos de datos | `receta.ts` |
| `frontend/src/app/services/` | Comunicarse con la API desde Angular | `recetas.service.ts` |
| Componentes y páginas de Angular | Gestionar la interacción y presentar datos | `pages/receta-detalle` |
| `backend/src/routes/` | Definir endpoints, autenticación y validación de entrada | `recetas.routes.js` |
| `backend/src/services/` | Implementar operaciones y acceso a datos | `recetas.service.js` |
| `database/` | Mantener los scripts SQL disponibles | `script_1_BD.sql` |

## Modelos de Angular

Los modelos del frontend se representan mediante interfaces TypeScript. Estas definen los campos y tipos esperados y permiten comprobar su uso durante el desarrollo. Las interfaces desaparecen al compilar y no sustituyen la validación de entradas en el backend.

En Cooked, las interfaces reflejan fielmente lo que devuelve la API, y los servicios las usan como tipo de respuesta. Así, un componente que lea un campo que no existe, o que trate como obligatorio un campo que puede ser `null`, falla al compilar y no en producción. Se mantienen los nombres de la API (tiempo_preparacion_min, imagen_url...) para que el modelo del frontend sea un espejo directo de la respuesta.

### Ejemplo de modelo principal

Archivo: `frontend/src/app/models/receta.ts`.

```typescript
export interface Receta {
  id: number;
  titulo: string;
  descripcion: string | null;
  imagen_url: string | null;
  raciones: number;
  tiempo_preparacion_min: number;
  dificultad: 'facil' | 'media' | 'dificil';
  valoracion_media: number;
  num_resenas: number;
  creado_en: string;
  autor: { id: number | null; nombre_visible: string | null; avatar_url: string | null };
  ingredientes: { id: number; nombre: string; cantidad: number | null; unidad: string | null }[];
  pasos: { numero: number; instruccion: string }[];
  categorias: { id: number; nombre: string }[];
}
```

`Receta` agrupa en un objeto lo que la base de datos guarda en varias tablas (receta, autor, ingredientes, pasos y categorías). Los campos que admiten `null` representan ausencia de datos por ser campos opcionales, el autor puede haberse eliminado, y la cantidad y la unidad de un ingrediente que falta pasará a ser "al gusto". En el caso de `dificultad` es un tipo literal que solo admite entre tres valores, igual que el tipo enumerado de PostgreSQL.

### Ejemplo de reutilización de modelos

Archivo: `frontend/src/app/models/social.ts`.

```typescript
// COMPLETAR: pegar las interfaces reales UsuarioSocial y Amigo,
// o un ejemplo equivalente que permita explicar extends.
```

[COMPLETAR: explicar qué datos se reutilizan y por qué se añaden campos específicos de una amistad. Distinguir el id del usuario del identificador de la amistad.]

## Correspondencia entre persistencia, API y frontend

| Concepto | Tabla o consulta de PostgreSQL | Respuesta de la API | Modelo del frontend |
|---|---|---|---|
| Perfil de usuario | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| Receta | recetas, usuarios, receta_ingredientes, ingredientes, pasos_receta, receta_categorias y categorias | `GET /api/recetas/:id` devuelve la receta con el autor y los arrays de ingredientes, pasos y categorías | `Receta` |
| Listado de recetas | recetas filtradas por título, tiempo y categorías | `GET /api/recetas` devuelve `{ items, total, pagina, limite }` con un resumen de cada receta | `Pagina<RecetaResumen>` |
| Reseñas de una receta | `resenas` y `usuarios` | `GET /api/recetas/:id/resenas` devuelve una página de reseñas con el nombre visible y el avatar de cada autor | [COMPLETAR] |
| Amistad | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

[COMPLETAR: explicar si la API combina tablas, cambia nombres de campos o devuelve solo una parte de los datos. No incluir contraseñas, hashes ni tokens.]

## Ejemplo completo de funcionamiento

Caso seleccionado: **[COMPLETAR: por ejemplo, listar amigos o consultar una receta]**.

1. El usuario [COMPLETAR: acción en la interfaz].
2. El componente [COMPLETAR: archivo y método] llama al servicio Angular.
3. El servicio realiza [COMPLETAR: método HTTP y endpoint].
4. El backend [COMPLETAR: autenticación, validación y operación].
5. PostgreSQL [COMPLETAR: consulta o actualización].
6. La API devuelve [COMPLETAR: estructura resumida].
7. El componente actualiza [COMPLETAR: estado y elementos de la interfaz].

```json
{
  "COMPLETAR": "Ejemplo anonimizado de una respuesta real"
}
```

## Validación e integridad

[COMPLETAR: describir únicamente mecanismos presentes en el código, como validación de identificadores y campos, comprobación de permisos, consultas parametrizadas y restricciones de la base de datos.]

| Regla | Dónde se aplica | Comportamiento ante un incumplimiento |
|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

# Funcionalidades y verificación

## Funcionalidades implementadas en esta iteración

<!-- Incluir el trabajo del equipo, no solo el de un integrante.
No presentar el mockup o un botón desactivado como una función terminada. -->

| Funcionalidad | Responsable | Tarea de Jira | Estado y evidencia |
|---|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

## Otras funcionalidades desarrolladas

[COMPLETAR: avances de la aplicación que no estén centrados en el modelo de datos. Si procede, describir la reorganización visual o la gestión de imágenes y señalar su alcance real.]

## Pruebas realizadas

| Caso | Procedimiento o entrada | Resultado esperado | Resultado obtenido | Evidencia |
|---|---|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

[COMPLETAR: indicar las herramientas utilizadas, la versión probada y si las pruebas son manuales o automatizadas. Una compilación correcta no demuestra por sí sola el funcionamiento de todos los flujos.]

<!-- Descomentar cuando existan las capturas:
![Ejemplo de funcionamiento en la interfaz.](imagenes/prueba-interfaz.png){#fig-prueba-interfaz width=90%}

![Prueba de la API con datos sensibles ocultos.](imagenes/prueba-api.png){#fig-prueba-api width=90%}
-->

## Integración del trabajo

[COMPLETAR: explicar el uso de ramas, commits y pull requests, las revisiones realizadas y los conflictos relevantes resueltos.]

| Pull request o commit | Cambios incorporados | Estado |
|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

# Sprint backlog del sprint actual

## Objetivo y planificación

- **Sprint:** [COMPLETAR].
- **Fechas:** [COMPLETAR].
- **Objetivo acordado:** [COMPLETAR].
- **Unidad de estimación utilizada:** [COMPLETAR: puntos, horas u otra].

[COMPLETAR: explicar cómo se seleccionaron las tareas y se distribuyó el trabajo. No interpretar las estimaciones como horas si el equipo no utiliza esa unidad.]

## Backlog del equipo

| Identificador | Tarea | Responsable | Estimación | Criterio de aceptación resumido | Estado a fecha del informe |
|---|---|---|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

<!--
![Sprint backlog del equipo en Jira.](imagenes/sprint-backlog.png){#fig-sprint-backlog width=100%}
-->

## Ajustes de alcance y bloqueos

[COMPLETAR: indicar tareas añadidas, retiradas o redefinidas, su motivo y su impacto. Si no hubo ajustes, indicarlo. Distinguir el estado a fecha de redacción del cierre definitivo del sprint.]

# Análisis del rendimiento del sprint anterior

## Datos del dashboard de la iteración 0

- **Sprint analizado:** [COMPLETAR].
- **Periodo:** [COMPLETAR].
- **Fecha de extracción del dashboard:** [COMPLETAR].

| Indicador | Valor | Fuente o criterio |
|---|---|---|
| Tareas comprometidas al inicio | [COMPLETAR] | [COMPLETAR] |
| Tareas del compromiso inicial terminadas | [COMPLETAR] | [COMPLETAR] |
| Tareas del compromiso inicial pendientes | [COMPLETAR] | [COMPLETAR] |
| Trabajo añadido durante el sprint | [COMPLETAR] | [COMPLETAR] |
| Estimación inicial total, si está disponible | [COMPLETAR] | [COMPLETAR: unidad] |
| Estimación del compromiso inicial completado, si está disponible | [COMPLETAR] | [COMPLETAR: misma unidad] |

<!--
![Dashboard utilizado para analizar el sprint anterior.](imagenes/dashboard-anterior.png){#fig-dashboard-anterior width=100%}
-->

## Interpretación de los resultados

[COMPLETAR: comparar lo planificado con lo terminado e interpretar las gráficas reales del dashboard. Explicar los cambios de alcance para que la comparación sea coherente. No inventar métricas que Jira no proporcione.]

Si se calcula el cumplimiento por número de tareas, utilizar:

$$
\text{Cumplimiento del compromiso inicial (\%)} =
\frac{\text{Tareas iniciales terminadas}}{\text{Tareas comprometidas al inicio}}
\times 100
$$

[COMPLETAR: sustituir por los valores reales e interpretar el resultado. Si no hubo tareas comprometidas, el porcentaje no se calcula. El número de tareas no refleja necesariamente su esfuerzo.]

## Dificultades y causas

| Dificultad observada | Evidencia | Causa identificada | Impacto |
|---|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

## Mejoras para el sprint actual

| Mejora acordada | Problema que aborda | Cómo se comprobará |
|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

# Conclusiones y trabajo pendiente

[COMPLETAR: resumir qué objetivos se alcanzaron, cómo el modelo de datos facilita el desarrollo y qué dificultades se resolvieron.]

| Trabajo pendiente | Motivo | Próxima acción o tarea |
|---|---|---|
| [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |

[COMPLETAR: distinguir los compromisos de esta iteración de las mejoras futuras.]

# Referencias

<!-- Añadir solo fuentes realmente consultadas. Si ya utilizas un archivo .bib,
reemplaza esta lista por citas de Quarto y conserva la configuración existente. -->

- Enunciado de «Proyecto: iteración #1. Data Models», Campus Virtual de la ULL. [COMPLETAR: URL y fecha de consulta].
- Repositorio del proyecto Cooked. <https://github.com/SyTW2627/E06_Cooked>. Versión: [COMPLETAR].
- Tablero y dashboard de Jira del equipo. [COMPLETAR: enlace y fecha].
- [COMPLETAR: documentación técnica realmente consultada].

<!-- COMPROBACIÓN ANTES DE ENTREGAR
- No quedan marcadores COMPLETAR ni instrucciones de la plantilla.
- Se explica el modelo de datos y su uso real en la aplicación.
- El backlog incluye al equipo completo.
- Se interpreta el dashboard del sprint anterior.
- Se distingue lo terminado de lo previsto o pendiente.
- Las capturas no contienen tokens, contraseñas ni credenciales.
- Todas las imágenes existen y Quarto genera el informe correctamente.
-->
