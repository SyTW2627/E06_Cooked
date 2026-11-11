import { pool } from '../db.js';

export const ESTADOS_RECETA = Object.freeze([
  'pendiente',
  'en_preparacion',
  'finalizada',
]);

export async function listarRecetasGuardadas(usuarioId, estado) {
  const valores = [usuarioId];
  let filtroEstado = '';

  if (estado !== undefined) {
    valores.push(estado);
    filtroEstado = 'AND rg.estado = $2';
  }

  const resultado = await pool.query(
    `SELECT
       r.id,
       r.titulo,
       r.imagen_url,
       r.tiempo_preparacion_min,
       r.dificultad,
       r.valoracion_media,
       r.num_resenas,
       rg.estado,
       rg.creado_en AS guardada_en,
       rg.actualizado_en AS estado_actualizado_en
     FROM public.recetas_guardadas rg
     JOIN public.recetas r ON r.id = rg.receta_id
     WHERE rg.usuario_id = $1
       ${filtroEstado}
     ORDER BY rg.actualizado_en DESC, r.id DESC`,
    valores
  );

  return resultado.rows;
}

export async function guardarReceta(usuarioId, recetaId) {
  const resultado = await pool.query(
    `INSERT INTO public.recetas_guardadas (usuario_id, receta_id)
     VALUES ($1, $2)
     ON CONFLICT (usuario_id, receta_id) DO NOTHING
     RETURNING usuario_id, receta_id, estado, creado_en, actualizado_en`,
    [usuarioId, recetaId]
  );

  return resultado.rows[0] ?? null;
}

export async function cambiarEstadoReceta(usuarioId, recetaId, estado) {
  const resultado = await pool.query(
    `UPDATE public.recetas_guardadas
     SET estado = $3,
         actualizado_en = NOW()
     WHERE usuario_id = $1
       AND receta_id = $2
     RETURNING usuario_id, receta_id, estado, creado_en, actualizado_en`,
    [usuarioId, recetaId, estado]
  );

  return resultado.rows[0] ?? null;
}

export async function quitarRecetaGuardada(usuarioId, recetaId) {
  const resultado = await pool.query(
    `DELETE FROM public.recetas_guardadas
     WHERE usuario_id = $1
       AND receta_id = $2
     RETURNING receta_id`,
    [usuarioId, recetaId]
  );

  return resultado.rowCount > 0;
}