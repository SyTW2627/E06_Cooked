import { pool } from '../db.js';
import { recomendar } from './recomendador.service.js';
import { obtenerPreferencias } from './preferencias.service.js';

function identificador(valor) {
  if (valor === null || valor === undefined || valor === '') {
    throw new Error('Falta un identificador necesario para recomendar.');
  }

  const numero = Number(valor);

  if (!Number.isSafeInteger(numero) || numero <= 0) {
    throw new Error('Identificador inválido en los datos del recomendador.');
  }

  return numero;
}

function numero(valor) {
  if (valor === null || valor === undefined || valor === '') {
    throw new Error('Falta un valor numérico necesario para recomendar.');
  }

  const resultado = Number(valor);

  if (!Number.isFinite(resultado)) {
    throw new Error('Valor numérico inválido en los datos del recomendador.');
  }

  return resultado;
}

export async function obtenerRecomendaciones(
  usuarioId,
  { filtros = {}, limite = 6 } = {}
) {
  const idUsuario = identificador(usuarioId);

  // Todo el catálogo, sin aplicar filtros ni paginación.
  // ARRAY devuelve [] cuando la receta no tiene relaciones.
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

  // El colaborativo necesita las reseñas de todos los usuarios.
  const valoraciones = await pool.query(`
    SELECT usuario_id, receta_id, puntuacion
    FROM public.resenas
  `);

  const preferenciasGuardadas = await obtenerPreferencias(idUsuario);

  const recetas = catalogo.rows.map(receta => ({
    ...receta,
    id: identificador(receta.id),
    autor_id: receta.autor_id == null
      ? null
      : identificador(receta.autor_id),
    tiempo_preparacion_min: receta.tiempo_preparacion_min == null
      ? null
      : numero(receta.tiempo_preparacion_min),
    valoracion_media: numero(receta.valoracion_media),
    num_resenas: numero(receta.num_resenas),
    kcal_racion: receta.kcal_racion == null
      ? null
      : numero(receta.kcal_racion),
    categorias: (receta.categorias ?? []).map(identificador),
    ingredientes: (receta.ingredientes ?? []).map(identificador),
  }));

  const resenas = valoraciones.rows.map(resena => ({
    usuario_id: identificador(resena.usuario_id),
    receta_id: identificador(resena.receta_id),
    puntuacion: numero(resena.puntuacion),
  }));

  const preferencias = {
    categorias_favoritas:
      preferenciasGuardadas.categorias_favoritas.map(identificador),
    ingredientes_excluidos:
      preferenciasGuardadas.ingredientes_excluidos.map(identificador),
  };

  const resultados = recomendar({
    usuarioId: idUsuario,
    recetas,
    resenas,
    preferencias,
    filtros,
    limite,
  });

  // Completamos los resultados usando el catálogo ya cargado.
  // map mantiene exactamente el orden del algoritmo.
  const porId = new Map(recetas.map(receta => [receta.id, receta]));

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
    };
  });
}