# Modelo de preferencias del recomendador

## Objetivo

Permitir recomendaciones personalizadas aunque el usuario no complete
un formulario de gustos.

Se distinguen preferencias explícitas, preferencias implícitas,
restricciones y contexto temporal.

## Preferencias explícitas

Son opcionales y se almacenan en:

- preferencias_usuario: identifica la configuración del usuario.
- preferencias_usuario_categorias: categorías favoritas declaradas.
- preferencias_usuario_ingredientes_excluidos: ingredientes excluidos.

Las categorías favoritas aumentan la afinidad. No son filtros de exclusión.

Los ingredientes excluidos se aplican antes de puntuar las recetas,
comprobando sus relaciones en receta_ingredientes.

Sin configuración o sin categorías seleccionadas significa que no
existen gustos declarados; no impide recibir recomendaciones.

Una lista vacía de ingredientes excluidos significa que el usuario
no ha declarado exclusiones.

La exclusión por identificador no equivale a una clasificación de
alérgenos: no detecta automáticamente derivados, ingredientes
equivalentes ni contaminación cruzada.

## Preferencias implícitas

Se obtienen de las tablas existentes, sin duplicar sus datos:

| Fuente | Significado |
|---|---|
| resenas: puntuación 4 o 5 | Valoración positiva |
| resenas: puntuación 3 | Valoración neutral |
| resenas: puntuación 1 o 2 | Valoración negativa |
| recetas_guardadas | Interés por la receta |
| Estado finalizado en recetas_guardadas | Preparación declarada por el usuario |

Preparar una receta no implica que haya gustado.

No interactuar con una receta no equivale a una valoración negativa.

La puntuación de la reseña es la señal explícita de valoración.
El texto del comentario no se analiza automáticamente.

Si existen varias señales para el mismo usuario y receta,
la valoración tiene prioridad. No se consideran opiniones independientes.

No se utilizan visitas, clics ni tiempo de navegación.

## Perfil aprendido

El algoritmo relacionará las interacciones con:

- Categorías: receta_categorias y categorias.
- Ingredientes: receta_ingredientes e ingredientes.

Los ingredientes se identificarán por su ID, no por coincidencia
del nombre traducido. La calidad del catálogo y sus posibles
duplicados deberán revisarse.

Inicialmente el perfil se calcula al solicitar recomendaciones.
No se almacena una tabla adicional de afinidades calculadas.

Los pesos, la combinación de señales y los mínimos del filtrado
colaborativo se definirán en las tareas del algoritmo.

Las modificaciones o eliminaciones de reseñas y recetas guardadas
deben reflejarse en el siguiente cálculo.

## Restricciones y contexto

Los gustos aprendidos nunca anulan las exclusiones explícitas.

Los filtros temporales, como categoría o tiempo máximo de preparación,
se reciben en la petición y no modifican el perfil persistente.

Si no hay recetas compatibles, se devuelve una lista vacía;
no se eliminan restricciones para completar los resultados.

## Usuarios sin historial

Se utilizarán las preferencias declaradas, si existen, y una alternativa
basada en popularidad y variedad.

Las exclusiones se respetarán también sin historial.

## Integridad y actualización

Cada usuario puede tener una única configuración.

No se permiten categorías o ingredientes duplicados por usuario,
ni referencias a usuarios, categorías o ingredientes inexistentes.

La eliminación de un usuario elimina su configuración y relaciones.

La eliminación de una categoría elimina su relación de preferencia.
La eliminación de un ingrediente excluido queda restringida.

La API actualizará actualizado_en cuando cambie la configuración
y guardará sus relaciones dentro de una transacción.

## Ejemplo de representación para la futura API

Los identificadores siguientes son ilustrativos:

{
  "categorias_favoritas": [2, 5],
  "ingredientes_excluidos": [12]
}

No se aceptarán afinidades calculadas enviadas por el cliente.
La identidad del usuario procederá de la sesión autenticada.

## Extensiones posteriores

- Despensa: disponibilidad, cantidades y unidades.
- Cocina guiada: sesiones de preparación independientes.
- Planificador: candidatos ordenados por afinidad, con reglas propias
  de variedad, raciones y distribución.
- Dietas y alérgenos: requieren clasificación adicional del catálogo.
  No se consideran implementados mediante exclusiones por ingrediente.

## Alcance de SCRUM-43

Incluye el modelo, la migración y la comprobación de restricciones.

La API, el formulario y los cálculos de contenido y colaboración
se implementan en sus tareas correspondientes.


---
## API de preferencias — SCRUM-44

Ambos endpoints requieren autenticación Bearer.
La identidad se obtiene de la sesión autenticada.

### GET /api/usuario/me/preferencias

Devuelve 200 con:

{
  "preferencias": {
    "categorias_favoritas": [],
    "ingredientes_excluidos": []
  }
}

Si no existe configuración, devuelve ambas listas vacías.

### PUT /api/usuario/me/preferencias

Sustituye la configuración completa. Requiere ambas listas:

{
  "categorias_favoritas": [2],
  "ingredientes_excluidos": [12]
}

Los identificadores del ejemplo deben existir en el catálogo.

Cada lista admite hasta 100 identificadores enteros positivos,
sin duplicados. No se admiten campos adicionales.
Ambas listas vacías permiten eliminar las preferencias declaradas
y las exclusiones.

Devuelve 200 con un mensaje y las preferencias guardadas.
Devuelve 400 si los datos son inválidos o alguna referencia no existe.
Las peticiones sin una sesión válida devuelven 401.

El guardado se realiza en una transacción y utiliza un bloqueo
sobre la configuración del usuario para serializar sus actualizaciones.
Si una operación falla, se revierte la transacción.

### Verificación

Se comprobó manualmente la consulta, el guardado, la conservación
de datos tras rechazar un ingrediente inexistente y el vaciado.

Se añadieron 30 pruebas unitarias del servicio: validaciones,
consulta, confirmación, rollback y liberación de conexiones.