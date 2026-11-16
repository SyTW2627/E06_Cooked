import { pool } from '../db.js';

function errorValidacion(mensaje) {
  const error = new Error(mensaje);
  error.status = 400;
  return error;
}

export function validarPreferencias(datos) {
  const campos = [
    'categorias_favoritas',
    'ingredientes_excluidos',
  ];

  if (
    datos === null ||
    typeof datos !== 'object' ||
    Array.isArray(datos)
  ) {
    throw errorValidacion('Debes enviar un objeto JSON.');
  }

  if (Object.keys(datos).some(campo => !campos.includes(campo))) {
    throw errorValidacion(
      'Solo se permiten categorias_favoritas e ingredientes_excluidos.'
    );
  }

  const preferencias = {};

  for (const campo of campos) {
    const lista = datos[campo];

    if (!Array.isArray(lista)) {
      throw errorValidacion(`${campo} debe ser una lista.`);
    }

    if (lista.length > 100) {
      throw errorValidacion(
        `${campo} no puede contener más de 100 elementos.`
      );
    }

    if (
      !lista.every(id =>
        Number.isSafeInteger(id) &&
        id > 0 &&
        (campo !== 'categorias_favoritas' || id <= 2147483647)
      )
    ) {
      throw errorValidacion(
        `${campo} debe contener identificadores enteros positivos válidos.`
      );
    }

    if (new Set(lista).size !== lista.length) {
      throw errorValidacion(`${campo} no puede contener duplicados.`);
    }

    preferencias[campo] = [...lista].sort((a, b) => a - b);
  }

  return preferencias;
}

export async function obtenerPreferencias(
  usuarioId,
  conexion = pool
) {
  // Una única consulta obtiene ambas listas de forma consistente.
  const resultado = await conexion.query(
    `SELECT
       ARRAY(
         SELECT categoria_id
         FROM public.preferencias_usuario_categorias
         WHERE usuario_id = $1
         ORDER BY categoria_id
       ) AS categorias_favoritas,
       ARRAY(
         SELECT ingrediente_id
         FROM public.preferencias_usuario_ingredientes_excluidos
         WHERE usuario_id = $1
         ORDER BY ingrediente_id
       ) AS ingredientes_excluidos`,
    [usuarioId]
  );

  const preferencias = resultado.rows[0];

  return {
    categorias_favoritas:
      preferencias.categorias_favoritas.map(Number),
    ingredientes_excluidos:
      preferencias.ingredientes_excluidos.map(Number),
  };
}

export async function guardarPreferencias(usuarioId, datos) {
  const preferencias = validarPreferencias(datos);
  const conexion = await pool.connect();
  let errorConexion;

  try {
    await conexion.query('BEGIN');

    // Crea la configuración o bloquea la existente mientras se actualiza.
    // Las peticiones simultáneas del mismo usuario se procesan por orden
    // de adquisición del bloqueo.
    await conexion.query(
      `INSERT INTO public.preferencias_usuario (usuario_id)
       VALUES ($1)
       ON CONFLICT (usuario_id)
       DO UPDATE SET actualizado_en = CURRENT_TIMESTAMP`,
      [usuarioId]
    );

    const categorias = await conexion.query(
      `SELECT id
       FROM public.categorias
       WHERE id = ANY($1::integer[])
       FOR KEY SHARE`,
      [preferencias.categorias_favoritas]
    );

    if (
      categorias.rows.length !==
      preferencias.categorias_favoritas.length
    ) {
      throw errorValidacion(
        'Alguna de las categorías seleccionadas no existe.'
      );
    }

    const ingredientes = await conexion.query(
      `SELECT id
       FROM public.ingredientes
       WHERE id = ANY($1::bigint[])
       FOR KEY SHARE`,
      [preferencias.ingredientes_excluidos]
    );

    if (
      ingredientes.rows.length !==
      preferencias.ingredientes_excluidos.length
    ) {
      throw errorValidacion(
        'Alguno de los ingredientes seleccionados no existe.'
      );
    }

    await conexion.query(
      `DELETE FROM public.preferencias_usuario_categorias
       WHERE usuario_id = $1`,
      [usuarioId]
    );

    await conexion.query(
      `DELETE FROM public.preferencias_usuario_ingredientes_excluidos
       WHERE usuario_id = $1`,
      [usuarioId]
    );

    await conexion.query(
      `INSERT INTO public.preferencias_usuario_categorias
         (usuario_id, categoria_id)
       SELECT $1::bigint, id
       FROM unnest($2::integer[]) AS categorias(id)`,
      [usuarioId, preferencias.categorias_favoritas]
    );

    await conexion.query(
      `INSERT INTO public.preferencias_usuario_ingredientes_excluidos
         (usuario_id, ingrediente_id)
       SELECT $1::bigint, id
       FROM unnest($2::bigint[]) AS ingredientes(id)`,
      [usuarioId, preferencias.ingredientes_excluidos]
    );

    const guardadas = await obtenerPreferencias(
      usuarioId,
      conexion
    );

    await conexion.query('COMMIT');
    return guardadas;
  } catch (error) {
    try {
      await conexion.query('ROLLBACK');
    } catch (errorRollback) {
      errorConexion = errorRollback;
    }

    throw error;
  } finally {
    conexion.release(errorConexion);
  }
}