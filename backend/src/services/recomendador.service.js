// = SCRUM 98, recomendaciones sin historial =
// m: nº de reseñas a partir del cual se confía más en la media de la receta que en la media global.
export const MINIMO_VOTOS = 3;

// Puntos extra si la receta tiene alguna categoría favorita declarada. Da prioridad, pero no excluye
export const BONUS_CATEGORIA_FAVORITA = 0.5;

// v = nº de reseñas, R = media de la receta, m = mínimo de votos, C = media global.
export function puntuacionPopularidad(v, R, m, C) {
  return (v / (v + m)) * R + (m / (v + m)) * C;
}

// Media de todas las reseñas
function mediaGlobal(recetas) {
  let suma = 0;
  let votos = 0;
  for (const receta of recetas) {
    suma += receta.valoracion_media * receta.num_resenas;
    votos += receta.num_resenas;
  }
  return votos === 0 ? 0 : suma / votos;
}

// Filtros previos. Un dato desconocido (null) nunca cumple un filtro.
function esCandidata(receta, usuarioId, resenadas, preferencias, filtros) {
  const excluidos = preferencias.ingredientes_excluidos ?? [];
  const { tiempoMax, kcalMax, categoria } = filtros;

  if (receta.autor_id === usuarioId) return false;
  if (resenadas.has(receta.id)) return false;
  if (receta.ingredientes.some(id => excluidos.includes(id))) return false;
  if (tiempoMax != null && (receta.tiempo_preparacion_min == null || receta.tiempo_preparacion_min > tiempoMax)) return false;
  if (kcalMax != null && (receta.kcal_racion == null || receta.kcal_racion > kcalMax)) return false;
  if (categoria != null && !receta.categorias.includes(categoria)) return false;
  return true;
}

function motivoPopularidad(receta) {
  if (receta.num_resenas === 0) return 'Receta nueva, todavía sin reseñas';
  const media = String(Number(receta.valoracion_media.toFixed(1))).replace('.', ',');
  const resenas = receta.num_resenas === 1 ? 'reseña' : 'reseñas';
  return `Popular en Cooked: ${media} de media en ${receta.num_resenas} ${resenas}`;
}

// devuelve array de objetos ordenado de major a peor. (recetaId, puntuacion, motivo)
export function recomendar({
  usuarioId,
  recetas,
  resenas,
  preferencias = {},
  filtros = {},
  limite = 6,
}) {
  const resenadas = new Set(
    resenas.filter(r => r.usuario_id === usuarioId).map(r => r.receta_id)
  );
  const C = mediaGlobal(recetas);
  const favoritas = preferencias.categorias_favoritas ?? [];

  return recetas
    .filter(receta => esCandidata(receta, usuarioId, resenadas, preferencias, filtros))
    .map(receta => {
      const esFavorita = receta.categorias.some(id => favoritas.includes(id));
      const popularidad = puntuacionPopularidad(receta.num_resenas, receta.valoracion_media, MINIMO_VOTOS, C);
      return {
        receta,
        puntuacion: popularidad + (esFavorita ? BONUS_CATEGORIA_FAVORITA : 0),
        motivo: esFavorita ? 'Coincide con tu categoría favorita' : motivoPopularidad(receta),
      };
    })
    .sort((a, b) =>
      b.puntuacion - a.puntuacion ||
      b.receta.num_resenas - a.receta.num_resenas ||
      a.receta.id - b.receta.id
    )
    .slice(0, limite)
    .map(({ receta, puntuacion, motivo }) => ({
      recetaId: receta.id,
      puntuacion: Math.round(puntuacion * 100) / 100,
      motivo,
    }));
} // = SCRUM 98, recomendaciones sin historial =

