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
         temporizador_segundos,
         imagen_datos
       )
       SELECT
         $1,
         numero,
         instruccion,
         temporizador_segundos,
         imagen_datos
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
         completado_en,
         (imagen_datos IS NOT NULL) AS tiene_imagen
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
       completado_en,
       (imagen_datos IS NOT NULL) AS tiene_imagen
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

//  Completa un paso de una preparación pendiente, avanzando al siguiente paso si lo hay.
export async function completarPaso(
  usuarioId,
  preparacionId,
  numeroPaso
) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Serializa las operaciones de esta preparación.
    const resultadoPreparacion = await client.query(
      `SELECT estado, paso_actual
       FROM public.preparaciones
       WHERE id = $1 AND usuario_id = $2
       FOR UPDATE`,
      [preparacionId, usuarioId]
    );

    const preparacion = resultadoPreparacion.rows[0];

    if (!preparacion) {
      throw errorOperacion(404, 'Preparación no encontrada.');
    }

    if (preparacion.estado !== 'en_curso') {
      throw errorOperacion(
        409,
        'La preparación debe estar en curso para completar un paso.'
      );
    }

    const resultadoPaso = await client.query(
      `SELECT id, numero, completado_en, temporizador_segundos
       FROM public.preparacion_pasos
       WHERE preparacion_id = $1 AND numero = $2
       FOR UPDATE`,
      [preparacionId, numeroPaso]
    );

    const paso = resultadoPaso.rows[0];

    if (!paso) {
      throw errorOperacion(404, 'Paso no encontrado.');
    }

    // Reintentar una petición ya completada no avanza otro paso.
    if (paso.completado_en !== null) {
      const actualizada = await leerPreparacion(
        client,
        usuarioId,
        preparacionId
      );

      await client.query('COMMIT');
      return actualizada;
    }

    if (paso.numero !== preparacion.paso_actual) {
      throw errorOperacion(
        409,
        'Solo puedes completar el paso actual de la preparación.'
      );
    }

    const resultadoTemporizador = await client.query(
      `SELECT
         estado,
         (
           estado = 'en_marcha'
           AND termina_en <= clock_timestamp()
         ) AS vencido
       FROM public.preparacion_temporizadores
       WHERE paso_id = $1
       FOR UPDATE`,
      [paso.id]
    );

    const temporizador = resultadoTemporizador.rows[0];

    if (
      paso.temporizador_segundos !== null &&
      !temporizador
    ) {
      throw errorOperacion(
        409,
        'Este paso necesita un temporizador antes de poder completarse.'
      );
    }

    if (temporizador && temporizador.estado !== 'finalizado') {
      if (!temporizador.vencido) {
        throw errorOperacion(
          409,
          'El temporizador debe terminar antes de completar este paso.'
        );
      }

      // Reconoce el vencimiento aunque no hubiera una pantalla abierta.
      await client.query(
        `UPDATE public.preparacion_temporizadores
         SET estado = 'finalizado',
             restantes_segundos = 0,
             termina_en = NULL
         WHERE paso_id = $1`,
        [paso.id]
      );
    }

    await client.query(
      `UPDATE public.preparacion_pasos
       SET completado_en = clock_timestamp()
       WHERE id = $1`,
      [paso.id]
    );

    const siguiente = await client.query(
      `SELECT numero
       FROM public.preparacion_pasos
       WHERE preparacion_id = $1
         AND numero > $2
         AND completado_en IS NULL
       ORDER BY numero
       LIMIT 1`,
      [preparacionId, numeroPaso]
    );

    // En el último paso conservamos su número.
    // Finalizar la sesión será una operación independiente.
    const siguienteNumero = siguiente.rows[0]?.numero ?? numeroPaso;

    await client.query(
      `UPDATE public.preparaciones
       SET paso_actual = $1
       WHERE id = $2`,
      [siguienteNumero, preparacionId]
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

// Obtiene la imagen de un paso de preparación, si existe.
export async function obtenerImagenPasoPreparacion(
  usuarioId,
  preparacionId,
  pasoId
) {
  const resultado = await pool.query(
    `SELECT paso.imagen_datos
     FROM public.preparacion_pasos paso
     JOIN public.preparaciones preparacion
       ON preparacion.id = paso.preparacion_id
     WHERE preparacion.id = $1
       AND preparacion.usuario_id = $2
       AND paso.id = $3`,
    [preparacionId, usuarioId, pasoId]
  );

  const paso = resultado.rows[0];

  if (!paso || paso.imagen_datos === null) {
    throw errorOperacion(404, 'Imagen del paso no encontrada.');
  }

  return paso.imagen_datos;
}

export async function listarPreparacionesPendientes(usuarioId) {
  const resultado = await pool.query(
    `SELECT
       preparacion.id,
       preparacion.receta_id,
       preparacion.titulo,
       receta.imagen_url,
       preparacion.raciones,
       preparacion.estado,
       preparacion.paso_actual,
       preparacion.actualizado_en,
       COUNT(paso.id)::integer AS total_pasos,
       (
         COUNT(paso.id)
         FILTER (WHERE paso.completado_en IS NOT NULL)
       )::integer AS pasos_completados
     FROM public.preparaciones preparacion
     LEFT JOIN public.recetas receta
       ON receta.id = preparacion.receta_id
     LEFT JOIN public.preparacion_pasos paso
       ON paso.preparacion_id = preparacion.id
     WHERE preparacion.usuario_id = $1
       AND preparacion.estado IN ('en_curso', 'pausada')
     GROUP BY preparacion.id, receta.id
     ORDER BY preparacion.actualizado_en DESC, preparacion.id DESC`,
    [usuarioId]
  );

  return resultado.rows;
}


// Cambia el estado de una preparación pendiente a pausada o en curso, pausando o reanudando los temporizadores según corresponda.

export function pausarPreparacion(usuarioId, preparacionId) {
  return cambiarEstadoPreparacion(
    usuarioId,
    preparacionId,
    'pausar'
  );
}

// Cambia el estado de una preparación pendiente a pausada o en curso, pausando o reanudando los temporizadores según corresponda.
export function reanudarPreparacion(usuarioId, preparacionId) {
  return cambiarEstadoPreparacion(
    usuarioId,
    preparacionId,
    'reanudar'
  );
}

async function cambiarEstadoPreparacion(
  usuarioId,
  preparacionId,
  accion
) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Las operaciones sobre pasos y temporizadores también bloquean
    // primero esta fila, evitando cambios simultáneos incompatibles.
    const resultadoPreparacion = await client.query(
      `SELECT estado
       FROM public.preparaciones
       WHERE id = $1 AND usuario_id = $2
       FOR UPDATE`,
      [preparacionId, usuarioId]
    );

    const preparacion = resultadoPreparacion.rows[0];

    if (!preparacion) {
      throw errorOperacion(404, 'Preparación no encontrada.');
    }

    if (!['en_curso', 'pausada'].includes(preparacion.estado)) {
      throw errorOperacion(
        409,
        'Solo puedes pausar o reanudar una preparación pendiente.'
      );
    }

    const estadoDestino =
      accion === 'pausar' ? 'pausada' : 'en_curso';

    // Repetir una petición no vuelve a modificar las cuentas.
    if (preparacion.estado === estadoDestino) {
      const actualizada = await leerPreparacion(
        client,
        usuarioId,
        preparacionId
      );

      await client.query('COMMIT');

      return actualizada;
    }

    const resultadoTemporizadores = await client.query(
      `SELECT
         temporizador.paso_id,
         temporizador.duracion_segundos,
         temporizador.restantes_segundos,
         temporizador.estado,
         temporizador.termina_en,
         temporizador.pausado_por_preparacion
       FROM public.preparacion_temporizadores temporizador
       JOIN public.preparacion_pasos paso
         ON paso.id = temporizador.paso_id
       WHERE paso.preparacion_id = $1
       ORDER BY paso.numero
       FOR UPDATE OF temporizador`,
      [preparacionId]
    );

    // Consultamos la hora después de adquirir los bloqueos.
    const resultadoHora = await client.query(
      'SELECT clock_timestamp() AS ahora'
    );

    const ahora = new Date(resultadoHora.rows[0].ahora);

    for (const temporizador of resultadoTemporizadores.rows) {
      if (
        accion === 'pausar' &&
        temporizador.estado === 'en_marcha'
      ) {
        const restantes = Math.min(
          temporizador.duracion_segundos,
          Math.max(
            0,
            Math.ceil(
              (
                new Date(temporizador.termina_en).getTime() -
                ahora.getTime()
              ) / 1000
            )
          )
        );

        // Si ya había vencido, lo finalizamos en vez de pausarlo.
        await client.query(
          `UPDATE public.preparacion_temporizadores
           SET restantes_segundos = $2,
               estado = $3,
               termina_en = NULL,
               pausado_por_preparacion = $4
           WHERE paso_id = $1`,
          [
            temporizador.paso_id,
            restantes,
            restantes === 0 ? 'finalizado' : 'pausado',
            restantes > 0,
          ]
        );
      }

      if (
        accion === 'reanudar' &&
        temporizador.estado === 'pausado' &&
        temporizador.pausado_por_preparacion
      ) {
        const terminaEn = new Date(
          ahora.getTime() +
          temporizador.restantes_segundos * 1000
        );

        await client.query(
          `UPDATE public.preparacion_temporizadores
           SET estado = 'en_marcha',
               termina_en = $2,
               pausado_por_preparacion = false
           WHERE paso_id = $1`,
          [temporizador.paso_id, terminaEn]
        );
      }
    }

    await client.query(
      `UPDATE public.preparaciones
       SET estado = $1
       WHERE id = $2 AND usuario_id = $3`,
      [estadoDestino, preparacionId, usuarioId]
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

// Cambia el estado de una preparación pendiente a finalizada o abandonada, cerrando los temporizadores y actualizando la receta guardada según corresponda.
export function finalizarPreparacion(usuarioId, preparacionId) {
  return cerrarPreparacion(usuarioId, preparacionId, 'finalizada');
}

export function abandonarPreparacion(usuarioId, preparacionId) {
  return cerrarPreparacion(usuarioId, preparacionId, 'abandonada');
}

async function cerrarPreparacion(usuarioId, preparacionId, destino) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const resultado = await client.query(
      `SELECT estado, receta_id
       FROM public.preparaciones
       WHERE id = $1 AND usuario_id = $2
       FOR UPDATE`,
      [preparacionId, usuarioId]
    );

    const preparacion = resultado.rows[0];

    if (!preparacion) {
      throw errorOperacion(404, 'Preparación no encontrada.');
    }

    // Repetir la misma operación no modifica fechas ni la biblioteca.
    if (preparacion.estado === destino) {
      const actualizada = await leerPreparacion(
        client,
        usuarioId,
        preparacionId
      );

      await client.query('COMMIT');
      return actualizada;
    }

    if (!['en_curso', 'pausada'].includes(preparacion.estado)) {
      throw errorOperacion(
        409,
        'Esta preparación ya está cerrada.'
      );
    }

    if (destino === 'finalizada') {
      const pasos = await client.query(
        `SELECT id, completado_en
         FROM public.preparacion_pasos
         WHERE preparacion_id = $1
         ORDER BY numero
         FOR UPDATE`,
        [preparacionId]
      );

      if (
        pasos.rows.length === 0 ||
        pasos.rows.some(paso => paso.completado_en === null)
      ) {
        throw errorOperacion(
          409,
          'Debes completar todos los pasos antes de finalizar.'
        );
      }
    }

    const resultadoTemporizadores = await client.query(
      `SELECT
         temporizador.paso_id,
         temporizador.estado,
         temporizador.duracion_segundos,
         temporizador.restantes_segundos,
         temporizador.termina_en
       FROM public.preparacion_temporizadores temporizador
       JOIN public.preparacion_pasos paso
         ON paso.id = temporizador.paso_id
       WHERE paso.preparacion_id = $1
       ORDER BY paso.numero
       FOR UPDATE OF temporizador`,
      [preparacionId]
    );

    if (
      destino === 'finalizada' &&
      resultadoTemporizadores.rows.some(
        temporizador => temporizador.estado !== 'finalizado'
      )
    ) {
      throw errorOperacion(
        409,
        'Los temporizadores deben haber terminado antes de finalizar.'
      );
    }

    const resultadoHora = await client.query(
      'SELECT clock_timestamp() AS ahora'
    );

    const ahora = new Date(resultadoHora.rows[0].ahora);

    if (destino === 'abandonada') {
      for (const temporizador of resultadoTemporizadores.rows) {
        if (
          !['en_marcha', 'pausado'].includes(temporizador.estado)
        ) {
          continue;
        }

        const restantes =
          temporizador.estado === 'en_marcha'
            ? Math.min(
                temporizador.duracion_segundos,
                Math.max(
                  0,
                  Math.ceil(
                    (
                      new Date(temporizador.termina_en).getTime() -
                      ahora.getTime()
                    ) / 1000
                  )
                )
              )
            : temporizador.restantes_segundos;

        await client.query(
          `UPDATE public.preparacion_temporizadores
           SET estado = $2,
               restantes_segundos = $3,
               termina_en = NULL,
               pausado_por_preparacion = false
           WHERE paso_id = $1`,
          [
            temporizador.paso_id,
            restantes === 0 ? 'finalizado' : 'pausado',
            restantes,
          ]
        );
      }
    }

    await client.query(
      `UPDATE public.preparaciones
       SET estado = $1,
           finalizado_en = $2,
           abandonado_en = $3
       WHERE id = $4 AND usuario_id = $5`,
      [
        destino,
        destino === 'finalizada' ? ahora : null,
        destino === 'abandonada' ? ahora : null,
        preparacionId,
        usuarioId,
      ]
    );

    if (preparacion.receta_id !== null) {
      if (destino === 'finalizada') {
        await client.query(
          `INSERT INTO public.recetas_guardadas (
             usuario_id, receta_id, estado
           )
           VALUES ($1, $2, 'finalizada')
           ON CONFLICT (usuario_id, receta_id)
           DO UPDATE SET
             estado = EXCLUDED.estado,
             actualizado_en = CURRENT_TIMESTAMP`,
          [usuarioId, preparacion.receta_id]
        );
      } else {
        // La receta continúa guardada para poder intentarlo otra vez.
        // Conserva otros estados que el usuario hubiera elegido.
        await client.query(
          `UPDATE public.recetas_guardadas
           SET estado = 'pendiente',
               actualizado_en = CURRENT_TIMESTAMP
           WHERE usuario_id = $1
             AND receta_id = $2
             AND estado = 'en_preparacion'`,
          [usuarioId, preparacion.receta_id]
        );
      }
    }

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
// Registra rutas para pausar o reanudar una preparación pendiente, cambiando su estado y pausando o reanudando los temporizadores según corresponda.
export async function eliminarPreparacion(usuarioId, preparacionId) {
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

    if (!['finalizada', 'abandonada'].includes(preparacion.estado)) {
      throw errorOperacion(
        409,
        'Antes de eliminarla, debes finalizar o abandonar la preparación.'
      );
    }

    // Las relaciones ON DELETE CASCADE eliminan sus ingredientes,
    // pasos, imágenes y temporizadores. La receta original se conserva.
    await client.query(
      `DELETE FROM public.preparaciones
       WHERE id = $1 AND usuario_id = $2`,
      [preparacionId, usuarioId]
    );

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Lee el historial de preparaciones finalizadas o abandonadas de un usuario, paginando los resultados.
export async function listarHistorialPreparaciones(
  usuarioId,
  pagina = 1
) {
  const limite = 10;

  if (
    !Number.isSafeInteger(pagina) ||
    pagina < 1 ||
    pagina > 1000000
  ) {
    throw errorOperacion(400, 'La página del historial no es válida.');
  }

  const client = await pool.connect();

  try {
    await client.query(
      'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'
    );

    const recuento = await client.query(
      `SELECT COUNT(*)::integer AS total
       FROM public.preparaciones
       WHERE usuario_id = $1
         AND estado IN ('finalizada', 'abandonada')`,
      [usuarioId]
    );

    const resultado = await client.query(
      `SELECT
         preparacion.id,
         preparacion.receta_id,
         preparacion.titulo,
         preparacion.raciones,
         preparacion.estado,
         preparacion.paso_actual,
         preparacion.actualizado_en,
         preparacion.finalizado_en,
         preparacion.abandonado_en,
         COUNT(paso.id)::integer AS total_pasos,
         (
           COUNT(paso.id)
           FILTER (WHERE paso.completado_en IS NOT NULL)
         )::integer AS pasos_completados
       FROM public.preparaciones preparacion
       LEFT JOIN public.preparacion_pasos paso
         ON paso.preparacion_id = preparacion.id
       WHERE preparacion.usuario_id = $1
         AND preparacion.estado IN ('finalizada', 'abandonada')
       GROUP BY preparacion.id
       ORDER BY
         COALESCE(
           preparacion.finalizado_en,
           preparacion.abandonado_en
         ) DESC,
         preparacion.id DESC
       LIMIT $2 OFFSET $3`,
      [usuarioId, limite, (pagina - 1) * limite]
    );

    await client.query('COMMIT');

    return {
      preparaciones: resultado.rows,
      total: Number(recuento.rows[0].total),
      pagina,
      limite,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}