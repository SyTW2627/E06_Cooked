import { pool } from '../db.js';
import { obtenerPreferencias } from './preferencias.service.js';
import { recomendarReverse } from './reverse.service.js';


export async function obtenerRecomendacionesReverse(
  usuarioId,
  { objetivos = {}, filtros = {}, limite = 6 } = {}
) {
  const idUsuario = Number(usuarioId);


  const catalogo = await pool.query(`
    SELECT
      r.id,
      r.autor_id,
      r.titulo,
      r.imagen_url,
      r.dificultad,
      r.tiempo_preparacion_min,
      r.valoracion_media::float8 AS valoracion_media,
      r.num_resenas::int AS num_resenas,
      n.kcal_racion::float8 AS kcal_racion,
      n.proteinas_racion::float8 AS proteinas_racion,
      n.hidratos_racion::float8 AS hidratos_racion,
      n.grasas_racion::float8 AS grasas_racion,
      n.azucares_racion::float8 AS azucares_racion,
      ARRAY(
        SELECT rc.categoria_id
        FROM public.receta_categorias rc
        WHERE rc.receta_id = r.id
        ORDER BY rc.categoria_id
      ) AS categorias,
      ARRAY(
        SELECT ri.ingrediente_id
        FROM public.receta_ingredientes ri
        WHERE ri.receta_id = r.id
        ORDER BY ri.ingrediente_id
      ) AS ingredientes
    FROM public.recetas r
    LEFT JOIN public.recetas_nutricion n ON n.receta_id = r.id
    ORDER BY r.id
  `);


  const valoraciones = await pool.query(`
    SELECT usuario_id, receta_id, puntuacion
    FROM public.resenas
  `);


  const preferenciasGuardadas = await obtenerPreferencias(idUsuario);


  const recetas = catalogo.rows.map(receta => ({
    ...receta,
    id: Number(receta.id),
    autor_id: receta.autor_id == null
      ? null
      : Number(receta.autor_id),
    categorias: (receta.categorias ?? []).map(Number),
    ingredientes: (receta.ingredientes ?? []).map(Number),
  }));

  const resenas = valoraciones.rows.map(resena => ({
    usuario_id: Number(resena.usuario_id),
    receta_id: Number(resena.receta_id),
    puntuacion: Number(resena.puntuacion),
  }));

  const preferencias = {
    categorias_favoritas:
      preferenciasGuardadas.categorias_favoritas.map(Number),
    ingredientes_excluidos:
      preferenciasGuardadas.ingredientes_excluidos.map(Number),
  };


  const resultados = recomendarReverse({
    usuarioId: idUsuario,
    recetas,
    resenas,
    preferencias,
    objetivos,
    filtros,
    limite,
  });


  const porId = new Map(
    recetas.map(receta => [receta.id, receta])
  );

  return resultados.map(resultado => {
    const receta = porId.get(resultado.recetaId);

    return {
      ...resultado,
      titulo: receta.titulo,
      imagen_url: receta.imagen_url,
      dificultad: receta.dificultad,
      tiempo_preparacion_min: receta.tiempo_preparacion_min,
      valoracion_media: receta.valoracion_media,
      num_resenas: receta.num_resenas,
      kcal_racion: receta.kcal_racion,
      proteinas_racion: receta.proteinas_racion,
      hidratos_racion: receta.hidratos_racion,
      grasas_racion: receta.grasas_racion,
      azucares_racion: receta.azucares_racion,
    };
  });
}