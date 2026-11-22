import { pool } from '../db.js';

function errorOperacion(status, mensaje) {
  return Object.assign(new Error(mensaje), { status });
}

export async function iniciarPreparacion(usuarioId, recetaId, raciones) {
  const client = await pool.connect();

  try {
    // Mantiene una versión coherente de la receta mientras la copiamos.
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');

    const resultadoReceta = await client.query(
      `SELECT id, titulo, raciones
       FROM public.recetas
       WHERE id = $1
       FOR SHARE`,
      [recetaId]
    );

    const receta = resultadoReceta.rows[0];

    if (!receta) {
      throw errorOperacion(404, 'Receta no encontrada.');
    }

    const pendiente = await client.query(
      `SELECT id
       FROM public.preparaciones
       WHERE usuario_id = $1
         AND receta_id = $2
         AND estado IN ('en_curso', 'pausada')`,
      [usuarioId, recetaId]
    );

    if (pendiente.rows.length > 0) {
      throw errorOperacion(
        409,
        'Ya tienes una preparación pendiente de esta receta.'
      );
    }

    const resultadoPreparacion = await client.query(
      `INSERT INTO public.preparaciones (
         usuario_id,
         receta_id,
         titulo,
         raciones_originales,
         raciones
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [usuarioId, recetaId, receta.titulo, receta.raciones, raciones]
    );

    const id = resultadoPreparacion.rows[0].id;

    const ingredientesCopiados = await client.query(
      `INSERT INTO public.preparacion_ingredientes (
         preparacion_id,
         nombre,
         cantidad_original,
         unidad
       )
       SELECT $1, i.nombre, ri.cantidad, ri.unidad
       FROM public.receta_ingredientes ri
       JOIN public.ingredientes i ON i.id = ri.ingrediente_id
       WHERE ri.receta_id = $2
       ORDER BY i.nombre, i.id`,
      [id, recetaId]
    );

    const pasosCopiados = await client.query(
      `INSERT INTO public.preparacion_pasos (
         preparacion_id,
         numero,
         instruccion,
         temporizador_segundos
       )
       SELECT $1, numero, instruccion, temporizador_segundos
       FROM public.pasos_receta
       WHERE receta_id = $2
       ORDER BY numero`,
      [id, recetaId]
    );

    if (ingredientesCopiados.rowCount === 0 || pasosCopiados.rowCount === 0) {
      throw errorOperacion(
        409,
        'La receta necesita ingredientes y pasos para iniciar la preparación.'
      );
    }

    // Selecciona el primer paso real de la receta.
    // La clave foránea del paso actual se comprueba en el COMMIT.
    const resultado = await client.query(
      `UPDATE public.preparaciones
       SET paso_actual = (
         SELECT MIN(numero)
         FROM public.preparacion_pasos
         WHERE preparacion_id = $1
       )
       WHERE id = $1
       RETURNING *`,
      [id]
    );

    // Los temporizadores quedan preparados, sin arrancar.
    await client.query(
      `INSERT INTO public.preparacion_temporizadores (
         paso_id,
         duracion_segundos,
         restantes_segundos
       )
       SELECT id, temporizador_segundos, temporizador_segundos
       FROM public.preparacion_pasos
       WHERE preparacion_id = $1
         AND temporizador_segundos IS NOT NULL`,
      [id]
    );

    await client.query(
      `INSERT INTO public.recetas_guardadas (
         usuario_id, receta_id, estado
       )
       VALUES ($1, $2, 'en_preparacion')
       ON CONFLICT (usuario_id, receta_id)
       DO UPDATE SET
         estado = EXCLUDED.estado,
         actualizado_en = CURRENT_TIMESTAMP`,
      [usuarioId, recetaId]
    );

    const ingredientes = await client.query(
      `SELECT
         id,
         nombre,
         cantidad_original,
         ROUND(
           cantidad_original * $2::numeric / $3::numeric,
           4
         ) AS cantidad,
         unidad
       FROM public.preparacion_ingredientes
       WHERE preparacion_id = $1
       ORDER BY id`,
      [id, raciones, receta.raciones]
    );

    const pasos = await client.query(
      `SELECT
         id,
         numero,
         instruccion,
         temporizador_segundos,
         completado_en
       FROM public.preparacion_pasos
       WHERE preparacion_id = $1
       ORDER BY numero`,
      [id]
    );

    await client.query('COMMIT');

    return {
      ...resultado.rows[0],
      ingredientes: ingredientes.rows.map((ingrediente) => ({
        ...ingrediente,
        cantidad_original: ingrediente.cantidad_original === null
          ? null
          : Number(ingrediente.cantidad_original),
        cantidad: ingrediente.cantidad === null
          ? null
          : Number(ingrediente.cantidad),
      })),
      pasos: pasos.rows,
    };
  } catch (error) {
    await client.query('ROLLBACK');

    // Dos peticiones simultáneas tampoco pueden crear duplicados.
    if (
      error.code === '23505' &&
      error.constraint === 'uq_preparaciones_pendiente'
    ) {
      throw errorOperacion(
        409,
        'Ya tienes una preparación pendiente de esta receta.'
      );
    }

    if (error.code === '40001' || error.code === '40P01') {
      throw errorOperacion(
        409,
        'Los datos han cambiado durante la operación. Vuelve a intentarlo.'
      );
    }

    throw error;
  } finally {
    client.release();
  }
}

// Lee la preparación y sus ingredientes y pasos, sin bloquear nada.

async function leerPreparacion(client, usuarioId, preparacionId) {
  const resultado = await client.query(
    `SELECT *
     FROM public.preparaciones
     WHERE id = $1 AND usuario_id = $2`,
    [preparacionId, usuarioId]
  );

  const preparacion = resultado.rows[0];

  if (!preparacion) {
    throw errorOperacion(404, 'Preparación no encontrada.');
  }

  const ingredientes = await client.query(
    `SELECT
       id,
       nombre,
       cantidad_original,
       ROUND(
         cantidad_original * $2::numeric / $3::numeric,
         4
       ) AS cantidad,
       unidad
     FROM public.preparacion_ingredientes
     WHERE preparacion_id = $1
     ORDER BY id`,
    [
      preparacionId,
      preparacion.raciones,
      preparacion.raciones_originales,
    ]
  );

  const pasos = await client.query(
    `SELECT
       id,
       numero,
       instruccion,
       temporizador_segundos,
       completado_en
     FROM public.preparacion_pasos
     WHERE preparacion_id = $1
     ORDER BY numero`,
    [preparacionId]
  );

  return {
    ...preparacion,
    ingredientes: ingredientes.rows.map((ingrediente) => ({
      ...ingrediente,
      cantidad_original: ingrediente.cantidad_original === null
        ? null
        : Number(ingrediente.cantidad_original),
      cantidad: ingrediente.cantidad === null
        ? null
        : Number(ingrediente.cantidad),
    })),
    pasos: pasos.rows,
  };
}

// Obtiene la preparación y sus ingredientes y pasos, sin bloquear nada.
export async function obtenerPreparacion(usuarioId, preparacionId) {
  const client = await pool.connect();

  try {
    await client.query(
      'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'
    );

    const preparacion = await leerPreparacion(
      client,
      usuarioId,
      preparacionId
    );

    await client.query('COMMIT');

    return preparacion;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}


// Cambia las raciones de una preparación pendiente, recalculando las cantidades de los ingredientes.
export async function cambiarRaciones(
  usuarioId,
  preparacionId,
  raciones
) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const resultado = await client.query(
      `SELECT estado
       FROM public.preparaciones
       WHERE id = $1 AND usuario_id = $2
       FOR UPDATE`,
      [preparacionId, usuarioId]
    );

    const preparacion = resultado.rows[0];

    if (!preparacion) {
      throw errorOperacion(404, 'Preparación no encontrada.');
    }

    if (!['en_curso', 'pausada'].includes(preparacion.estado)) {
      throw errorOperacion(
        409,
        'Solo puedes cambiar las raciones de una preparación pendiente.'
      );
    }

    await client.query(
      `UPDATE public.preparaciones
       SET raciones = $1
       WHERE id = $2 AND usuario_id = $3`,
      [raciones, preparacionId, usuarioId]
    );

    const actualizada = await leerPreparacion(
      client,
      usuarioId,
      preparacionId
    );

    await client.query('COMMIT');

    return actualizada;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Busca una preparación pendiente de una receta concreta para un usuario concreto.

export async function buscarPreparacionPendiente(usuarioId, recetaId) {
  const resultado = await pool.query(
    `SELECT id
     FROM public.preparaciones
     WHERE usuario_id = $1
       AND receta_id = $2
       AND estado IN ('en_curso', 'pausada')`,
    [usuarioId, recetaId]
  );

  return resultado.rows[0] ?? null;
}