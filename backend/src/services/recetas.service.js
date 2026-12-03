import { pool } from '../db.js';
import {
  calcularIngredientesNuevos,
  calcularNutricion,
} from './ingredientes.service.js';

// Consulta una receta completa.
export async function obtenerReceta(id) {
  const receta = await pool.query(
    `SELECT
       r.id,
       r.titulo,
       r.descripcion,
       r.imagen_url,
       r.raciones,
       r.tiempo_preparacion_min,
       r.dificultad,
       r.valoracion_media::float8 AS valoracion_media,
       r.num_resenas,
       r.creado_en,
       u.id AS autor_id,
       u.nombre_visible,
       u.avatar_url
     FROM recetas r
     LEFT JOIN usuarios u ON u.id = r.autor_id
     WHERE r.id = $1`,
    [id]
  );

  if (receta.rows.length === 0) return null;

  const ingredientes = await pool.query(
    `SELECT
       i.id,
       i.nombre,
       ri.cantidad::float8 AS cantidad,
       ri.unidad,
       i.kcal_100g::float8 AS kcal_100g,
       i.proteinas_100g::float8 AS proteinas_100g,
       i.hidratos_100g::float8 AS hidratos_100g,
       i.azucares_100g::float8 AS azucares_100g,
       i.grasas_100g::float8 AS grasas_100g,
       i.gramos_por_unidad::float8 AS gramos_por_unidad
     FROM receta_ingredientes ri
     JOIN ingredientes i ON i.id = ri.ingrediente_id
     WHERE ri.receta_id = $1
     ORDER BY i.nombre`,
    [id]
  );

  const pasos = await pool.query(
    `SELECT
       id,
       numero,
       instruccion,
       temporizador_segundos,
       CASE
         WHEN imagen_datos IS NOT NULL
         THEN '/api/recetas/' || receta_id::text
           || '/pasos/' || id::text || '/imagen'
         ELSE NULL
       END AS imagen_url
     FROM public.pasos_receta
     WHERE receta_id = $1
     ORDER BY numero`,
    [id]
  );

  const categorias = await pool.query(
    `SELECT c.id, c.nombre
     FROM receta_categorias rc
     JOIN categorias c ON c.id = rc.categoria_id
     WHERE rc.receta_id = $1
     ORDER BY c.id`,
    [id]
  );

  const {
    autor_id,
    nombre_visible,
    avatar_url,
    ...datosReceta
  } = receta.rows[0];

  return {
    ...datosReceta,
    autor: {
      id: autor_id,
      nombre_visible,
      avatar_url,
    },
    ingredientes: ingredientes.rows,
    pasos: pasos.rows,
    categorias: categorias.rows,
    nutricion: calcularNutricion(
      ingredientes.rows,
      datosReceta.raciones
    ),
  };
}

// Consulta el catálogo con filtros y paginación.
export async function listarRecetas({
  q,
  categorias,
  tiempoMax = null,
  kcalMax = null,
  autorId = null,
  pagina,
  limite,
}) {
  const condiciones = [];
  const valores = [];

  if (q) {
    const texto = q.replace(/[\\%_]/g, '\\$&');
    valores.push(`%${texto}%`);
    condiciones.push(`unaccent(r.titulo) ILIKE unaccent($${valores.length})`);
  }

  if (tiempoMax !== null) {
    valores.push(tiempoMax);
    condiciones.push(
      `r.tiempo_preparacion_min <= $${valores.length}`
    );
  }

  if (kcalMax !== null) {
    valores.push(kcalMax);
    condiciones.push(`n.kcal_racion <= $${valores.length}`);
  }

  if (autorId !== null) {
    valores.push(autorId);
    condiciones.push(`r.autor_id = $${valores.length}`);
  }

  for (const idCategoria of categorias) {
    valores.push(idCategoria);
    condiciones.push(
      `r.id IN (
         SELECT receta_id
         FROM receta_categorias
         WHERE categoria_id = $${valores.length}
       )`
    );
  }

  const where = condiciones.length > 0
    ? 'WHERE ' + condiciones.join(' AND ')
    : '';

  const conteo = await pool.query(
    `SELECT COUNT(*) AS total
     FROM recetas r
     LEFT JOIN recetas_nutricion n ON n.receta_id = r.id
     ${where}`,
    valores
  );

  const offset = (pagina - 1) * limite;

  const lista = await pool.query(
    `SELECT
       r.id,
       r.titulo,
       r.imagen_url,
       r.tiempo_preparacion_min,
       r.dificultad,
       r.valoracion_media::float8 AS valoracion_media,
       r.num_resenas,
       n.kcal_racion::float8 AS kcal_racion
     FROM recetas r
     LEFT JOIN recetas_nutricion n ON n.receta_id = r.id
     ${where}
     ORDER BY
       r.valoracion_media DESC,
       r.num_resenas DESC,
       r.id
     LIMIT $${valores.length + 1}
     OFFSET $${valores.length + 2}`,
    [...valores, limite, offset]
  );

  return {
    items: lista.rows,
    total: conteo.rows[0].total,
    pagina,
    limite,
  };
}

// Crea una receta y sus relaciones.
export async function crearReceta(autorId, datos) {
  const nutrientesNuevos = await calcularIngredientesNuevos(
    datos.ingredientes
  );

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `INSERT INTO recetas (
         autor_id,
         titulo,
         descripcion,
         raciones,
         tiempo_preparacion_min,
         dificultad
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        autorId,
        datos.titulo,
        datos.descripcion,
        datos.raciones,
        datos.tiempo_preparacion_min,
        datos.dificultad,
      ]
    );

    const recetaId = rows[0].id;

    await guardarPasosReceta(client, recetaId, datos.pasos);

    for (const categoriaId of datos.categorias) {
      await client.query(
        `INSERT INTO receta_categorias (receta_id, categoria_id)
         VALUES ($1, $2)`,
        [recetaId, categoriaId]
      );
    }

    for (const ing of datos.ingredientes) {
      const nombre = ing.nombre.trim();
      const nuevo = nutrientesNuevos.get(nombre.toLowerCase());

      if (nuevo) {
        await client.query(
          `INSERT INTO ingredientes (
             nombre,
             kcal_100g,
             proteinas_100g,
             hidratos_100g,
             azucares_100g,
             grasas_100g,
             gramos_por_unidad
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (lower(nombre)) DO NOTHING`,
          [
            nombre.charAt(0).toUpperCase()
              + nombre.slice(1).toLowerCase(),
            nuevo.kcal_100g ?? null,
            nuevo.proteinas_100g ?? null,
            nuevo.hidratos_100g ?? null,
            nuevo.azucares_100g ?? null,
            nuevo.grasas_100g ?? null,
            nuevo.gramos_por_unidad ?? null,
          ]
        );
      }

      const { rows: [ingrediente] } = await client.query(
        `SELECT id
         FROM ingredientes
         WHERE lower(nombre) = lower($1)`,
        [nombre]
      );

      if (!ingrediente) {
        const error = new Error('Ingrediente inexistente.');
        error.codigo = 'INGREDIENTE_NO_EXISTE';
        error.ingrediente = nombre;
        throw error;
      }

      await client.query(
        `INSERT INTO receta_ingredientes (
           receta_id,
           ingrediente_id,
           cantidad,
           unidad
         )
         VALUES ($1, $2, $3, $4)`,
        [
          recetaId,
          ingrediente.id,
          ing.cantidad ?? null,
          ing.unidad ?? null,
        ]
      );
    }

    await recalcularNutricionReceta(client, recetaId);
    await client.query('COMMIT');

    return recetaId;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Elimina una receta únicamente si pertenece al usuario.
export async function eliminarReceta(id, usuarioId) {
  const receta = await pool.query(
    'SELECT autor_id FROM recetas WHERE id = $1',
    [id]
  );

  if (receta.rows.length === 0) return 'no_existe';

  if (receta.rows[0].autor_id !== usuarioId) {
    return 'no_propietario';
  }

  await pool.query(
    'DELETE FROM recetas WHERE id = $1',
    [id]
  );

  return 'eliminada';
}

// Edita una receta conservando la identidad y fotos de sus pasos.
export async function editarReceta(id, usuarioId, datos) {
  const receta = await pool.query(
    'SELECT autor_id FROM recetas WHERE id = $1',
    [id]
  );

  if (receta.rows.length === 0) return 'no_existe';

  if (receta.rows[0].autor_id !== usuarioId) {
    return 'no_propietario';
  }

  const nutrientesNuevos = await calcularIngredientesNuevos(
    datos.ingredientes
  );

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query(
      `UPDATE recetas
       SET titulo = $2,
           descripcion = $3,
           raciones = $4,
           tiempo_preparacion_min = $5,
           dificultad = $6
       WHERE id = $1`,
      [
        id,
        datos.titulo,
        datos.descripcion,
        datos.raciones,
        datos.tiempo_preparacion_min,
        datos.dificultad,
      ]
    );

    await guardarPasosReceta(client, id, datos.pasos);

    await client.query(
      'DELETE FROM receta_categorias WHERE receta_id = $1',
      [id]
    );

    await client.query(
      'DELETE FROM receta_ingredientes WHERE receta_id = $1',
      [id]
    );

    for (const categoriaId of datos.categorias) {
      await client.query(
        `INSERT INTO receta_categorias (receta_id, categoria_id)
         VALUES ($1, $2)`,
        [id, categoriaId]
      );
    }

    for (const ing of datos.ingredientes) {
      const nombre = ing.nombre.trim();
      const nuevo = nutrientesNuevos.get(nombre.toLowerCase());

      if (nuevo) {
        await client.query(
          `INSERT INTO ingredientes (
             nombre,
             kcal_100g,
             proteinas_100g,
             hidratos_100g,
             azucares_100g,
             grasas_100g,
             gramos_por_unidad
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (lower(nombre)) DO NOTHING`,
          [
            nombre.charAt(0).toUpperCase()
              + nombre.slice(1).toLowerCase(),
            nuevo.kcal_100g ?? null,
            nuevo.proteinas_100g ?? null,
            nuevo.hidratos_100g ?? null,
            nuevo.azucares_100g ?? null,
            nuevo.grasas_100g ?? null,
            nuevo.gramos_por_unidad ?? null,
          ]
        );
      }

      const { rows: [ingrediente] } = await client.query(
        `SELECT id
         FROM ingredientes
         WHERE lower(nombre) = lower($1)`,
        [nombre]
      );

      if (!ingrediente) {
        const error = new Error('Ingrediente inexistente.');
        error.codigo = 'INGREDIENTE_NO_EXISTE';
        error.ingrediente = nombre;
        throw error;
      }

      await client.query(
        `INSERT INTO receta_ingredientes (
           receta_id,
           ingrediente_id,
           cantidad,
           unidad
         )
         VALUES ($1, $2, $3, $4)`,
        [
          id,
          ingrediente.id,
          ing.cantidad ?? null,
          ing.unidad ?? null,
        ]
      );
    }

    await recalcularNutricionReceta(client, id);
    await client.query('COMMIT');

    return 'editada';
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Actualiza la información nutricional de una receta.
export async function recalcularNutricionReceta(client, recetaId) {
  const { rows: [receta] } = await client.query(
    'SELECT raciones FROM recetas WHERE id = $1',
    [recetaId]
  );

  const { rows: ingredientes } = await client.query(
    `SELECT
       i.nombre,
       ri.cantidad::float8 AS cantidad,
       ri.unidad,
       i.kcal_100g::float8 AS kcal_100g,
       i.proteinas_100g::float8 AS proteinas_100g,
       i.hidratos_100g::float8 AS hidratos_100g,
       i.azucares_100g::float8 AS azucares_100g,
       i.grasas_100g::float8 AS grasas_100g,
       i.gramos_por_unidad::float8 AS gramos_por_unidad
     FROM receta_ingredientes ri
     JOIN ingredientes i ON i.id = ri.ingrediente_id
     WHERE ri.receta_id = $1`,
    [recetaId]
  );

  const { por_racion: p } = calcularNutricion(
    ingredientes,
    receta.raciones
  );

  await client.query(
    `INSERT INTO recetas_nutricion (
       receta_id,
       kcal_racion,
       proteinas_racion,
       hidratos_racion,
       azucares_racion,
       grasas_racion
     )
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (receta_id) DO UPDATE
     SET kcal_racion = EXCLUDED.kcal_racion,
         proteinas_racion = EXCLUDED.proteinas_racion,
         hidratos_racion = EXCLUDED.hidratos_racion,
         azucares_racion = EXCLUDED.azucares_racion,
         grasas_racion = EXCLUDED.grasas_racion`,
    [
      recetaId,
      p.kcal,
      p.proteinas_g,
      p.hidratos_g,
      p.azucares_g,
      p.grasas_g,
    ]
  );
}

// Guarda los pasos sin borrar los que siguen existiendo.
async function guardarPasosReceta(client, recetaId, pasos) {
  await client.query(
    'SET CONSTRAINTS public.uq_pasos_receta_numero DEFERRED'
  );

  const resultado = await client.query(
    `SELECT id, numero, temporizador_segundos
     FROM public.pasos_receta
     WHERE receta_id = $1
     ORDER BY numero
     FOR UPDATE`,
    [recetaId]
  );

  const existentes = resultado.rows;

  const porId = new Map(
    existentes.map((paso) => [Number(paso.id), paso])
  );

  const conservados = [];
  const utilizados = new Set();

  for (let i = 0; i < pasos.length; i++) {
    const entrada = pasos[i];

    // Compatibilidad con el formulario actual que envía textos.
    const datos = typeof entrada === 'string'
      ? {
          id: existentes[i]?.id,
          instruccion: entrada,
        }
      : entrada;

    const pasoId = datos.id ?? null;

    const existente = pasoId === null
      ? null
      : porId.get(Number(pasoId));

    if (
      pasoId !== null &&
      (!existente || utilizados.has(Number(pasoId)))
    ) {
      const error = new Error(
        'Los identificadores de los pasos no son válidos para esta receta.'
      );

      error.codigo = 'PASO_INVALIDO';
      throw error;
    }

    const tiempo = datos.temporizador_segundos === undefined
      ? existente?.temporizador_segundos ?? null
      : datos.temporizador_segundos;

    if (existente) {
      utilizados.add(Number(pasoId));

      await client.query(
        `UPDATE public.pasos_receta
         SET numero = $1,
             instruccion = $2,
             temporizador_segundos = $3
         WHERE id = $4 AND receta_id = $5`,
        [
          i + 1,
          datos.instruccion.trim(),
          tiempo,
          pasoId,
          recetaId,
        ]
      );

      conservados.push(pasoId);
    } else {
      const nuevo = await client.query(
        `INSERT INTO public.pasos_receta (
           receta_id,
           numero,
           instruccion,
           temporizador_segundos
         )
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [
          recetaId,
          i + 1,
          datos.instruccion.trim(),
          tiempo,
        ]
      );

      conservados.push(nuevo.rows[0].id);
    }
  }

  await client.query(
    `DELETE FROM public.pasos_receta
     WHERE receta_id = $1
       AND NOT (id = ANY($2::bigint[]))`,
    [recetaId, conservados]
  );
}