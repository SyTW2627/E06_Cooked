import { pool } from '../db.js';

const ORDENAR = {
  recientes: 'r.creado_en DESC, r.id DESC',
  valoradas: 'r.puntuacion DESC, r.creado_en DESC, r.id DESC',
}

export async function listarResenas(recetaId, pagina, limite, orden = 'recientes') {
  const conteo = await pool.query(
    `SELECT COUNT(*) AS total FROM resenas WHERE receta_id = $1`,
    [recetaId]
  );

  const offset = (pagina - 1) * limite;
  const lista = await pool.query(
    `SELECT r.id, r.puntuacion, r.comentario, r.creado_en,
            u.id AS usuario_id, u.nombre_visible, u.avatar_url
       FROM resenas r
       JOIN usuarios u ON u.id = r.usuario_id
      WHERE r.receta_id = $1
      ORDER BY ${ORDENAR[orden] ?? ORDENAR.recientes}
      LIMIT $2 OFFSET $3`,
    [recetaId, limite, offset]
  );

  const reparto = await pool.query(
    `SELECT puntuacion, COUNT(*)::int AS cantidad
    FROM resenas
    WHERE receta_id = $1
    GROUP BY puntuacion`, [recetaId]
  );
  const distribucion = [0,0,0,0,0];
  for (const fila of reparto.rows) {
    distribucion[fila.puntuacion - 1] = fila.cantidad;
  }
  return { items: lista.rows, total: conteo.rows[0].total, pagina, limite, distribucion };
}

export async function guardarResena(recetaId, usuarioId, puntuacion, comentario) {
  const receta = await pool.query(
    `SELECT autor_id FROM recetas WHERE id = $1`,[recetaId]
  );
  if (receta.rows.length === 0) return 'no_existe';
  if (receta.rows[0].autor_id === usuarioId) return 'propietario';

  // upsert (si ya tiene reseña en esta receta se actualiza, en otro caso se crea)
  const {rows} = await pool.query(
    `INSERT INTO resenas (usuario_id, receta_id, puntuacion, comentario)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (usuario_id, receta_id)
    DO UPDATE SET puntuacion = EXCLUDED.puntuacion, comentario = EXCLUDED.comentario
    RETURNING id, puntuacion, comentario, creado_en, actualizado_en`, [usuarioId, recetaId, puntuacion, comentario]
  );
  return rows[0];
}

export async function eliminarResena(recetaId, usuarioId) {
  const resultado = await pool.query(
    `DELETE FROM resenas WHERE receta_id = $1 AND usuario_id = $2`,[recetaId, usuarioId]
  );
  return resultado.rowCount > 0;
}

export async function listarMisResenas(usuarioId, pagina, limite) {
  const conteo = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM resenas
     WHERE usuario_id = $1`,
    [usuarioId]
  );

  const offset = (pagina - 1) * limite;

  const lista = await pool.query(
    `SELECT re.id, re.puntuacion, re.comentario,
            re.creado_en, re.actualizado_en,
            r.id AS receta_id, r.titulo AS receta_titulo
     FROM resenas re
     JOIN recetas r ON r.id = re.receta_id
     WHERE re.usuario_id = $1
     ORDER BY re.creado_en DESC, re.id DESC
     LIMIT $2 OFFSET $3`,
    [usuarioId, limite, offset]
  );

  return {
    items: lista.rows,
    total: conteo.rows[0].total,
    pagina,
    limite,
  };
}