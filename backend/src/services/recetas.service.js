import { pool } from '../db.js';

export async function obtenerReceta(id) {
  const { rows } = await pool.query(
    `SELECT r.id, r.titulo, r.descripcion, r.imagen_url, r.raciones,
            r.tiempo_preparacion_min, r.dificultad,
            r.valoracion_media::float8 AS valoracion_media,
            r.num_resenas, r.creado_en,
            jsonb_build_object('id', u.id, 'nombre_visible', u.nombre_visible,
                               'avatar_url', u.avatar_url) AS autor,
            COALESCE((SELECT jsonb_agg(jsonb_build_object(
                         'id', i.id, 'nombre', i.nombre,
                         'cantidad', ri.cantidad, 'unidad', ri.unidad)
                         ORDER BY i.nombre)
                        FROM receta_ingredientes ri
                        JOIN ingredientes i ON i.id = ri.ingrediente_id
                       WHERE ri.receta_id = r.id), '[]') AS ingredientes,
            COALESCE((SELECT jsonb_agg(jsonb_build_object(
                         'numero', p.numero, 'instruccion', p.instruccion)
                         ORDER BY p.numero)
                        FROM pasos_receta p
                       WHERE p.receta_id = r.id), '[]') AS pasos,
            COALESCE((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre))
                        FROM receta_categorias rc
                        JOIN categorias c ON c.id = rc.categoria_id
                       WHERE rc.receta_id = r.id), '[]') AS categorias
       FROM recetas r
       LEFT JOIN usuarios u ON u.id = r.autor_id
      WHERE r.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

//module.exports = { obtenerReceta };