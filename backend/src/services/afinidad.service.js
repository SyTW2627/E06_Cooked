import { pool } from '../db.js';
import { afinidadReceta } from './recomendador.service.js';
import { obtenerPreferencias } from './preferencias.service.js';


export async function obtenerAfinidad(usuarioId, recetaId) {
  const catalogo = await pool.query(`
    SELECT
      r.id,
      r.autor_id,
      r.titulo,
      r.tiempo_preparacion_min,
      r.valoracion_media::float8 AS valoracion_media,
      r.num_resenas::int AS num_resenas,
      n.kcal_racion::float8 AS kcal_racion,
      ARRAY(
        SELECT rc.categoria_id FROM public.receta_categorias rc
        WHERE rc.receta_id = r.id ORDER BY rc.categoria_id
      ) AS categorias,
      ARRAY(
        SELECT ri.ingrediente_id FROM public.receta_ingredientes ri
        WHERE ri.receta_id = r.id ORDER BY ri.ingrediente_id
      ) AS ingredientes
    FROM public.recetas r
    LEFT JOIN public.recetas_nutricion n ON n.receta_id = r.id
    ORDER BY r.id
  `);

  const valoraciones = await pool.query(
    'SELECT usuario_id, receta_id, puntuacion FROM public.resenas'
  );

  const preferencias = await obtenerPreferencias(usuarioId);

  const recetas = catalogo.rows.map(receta => ({
    ...receta,
    id: Number(receta.id),
    autor_id: receta.autor_id == null ? null : Number(receta.autor_id),
    categorias: receta.categorias.map(Number),
    ingredientes: receta.ingredientes.map(Number),
  }));

  const resenas = valoraciones.rows.map(resena => ({
    usuario_id: Number(resena.usuario_id),
    receta_id: Number(resena.receta_id),
    puntuacion: Number(resena.puntuacion),
  }));

  return afinidadReceta({
    usuarioId: Number(usuarioId),
    recetaId: Number(recetaId),
    recetas,
    resenas,
    preferencias,
  });
}
