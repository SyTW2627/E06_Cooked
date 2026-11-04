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