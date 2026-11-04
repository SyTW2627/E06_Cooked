import { pool } from '../db.js';

export async function listarResenas(recetaId, pagina, limite) {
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
      ORDER BY r.creado_en DESC, r.id DESC
      LIMIT $2 OFFSET $3`,
    [recetaId, limite, offset]
  );

  return { items: lista.rows, total: conteo.rows[0].total, pagina, limite };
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