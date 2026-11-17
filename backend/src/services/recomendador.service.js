// = SCRUM 98, recomendaciones sin historial =
// usa las preferencias del usuario (categoría fav y ingredientes excluidos) para dar algo de personalización
// pero en general usar la puntuación global de las recetas (usando la valoración de las reseñas)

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


// = SCRUM 51, recomendación por contenido =
// Cada receta se compara con el perfil del usuario (reseñas) usando TF-IDF y la similitud del coseno.

// Términos de una receta. El prefijo distingue la categoría 5 del ingrediente 5.
export function terminosReceta(receta) {
  return [
    ...receta.categorias.map(id => `c:${id}`),
    ...receta.ingredientes.map(id => `i:${id}`),
  ];
}

// idf(t) = ln(N / df), N = nº de recetas, df = nº de recetas que contienen t.
// Un término presente en todas las recetas vale 0: no distingue nada.
export function calcularIdf(recetas) {
  const df = new Map();
  for (const receta of recetas) {
    for (const termino of new Set(terminosReceta(receta))) {
      df.set(termino, (df.get(termino) ?? 0) + 1);
    }
  }

  const idf = new Map();
  for (const [termino, cuantas] of df) {
    idf.set(termino, Math.log(recetas.length / cuantas));
  }
  return idf;
}

// Cada término aparece como mucho una vez por receta, así que su peso es el idf.
export function vectorTfIdf(receta, idf) {
  return new Map(terminosReceta(receta).map(termino => [termino, idf.get(termino) ?? 0]));
}

function norma(vector) {
  let suma = 0;
  for (const valor of vector.values()) suma += valor * valor;
  return Math.sqrt(suma);
}

// cos(a, b) = sumatorio a*b / (|a|*|b|). 
export function similitudCoseno(a, b) {
  let producto = 0;
  for (const [termino, valor] of a) {
    producto += valor * (b.get(termino) ?? 0);
  }
  const normas = norma(a) * norma(b);
  return normas === 0 ? 0 : producto / normas;
}

export function perfilUsuario(usuarioId, resenas, vectores) {
  const perfil = new Map();
  for (const resena of resenas) {
    const vector = vectores.get(resena.receta_id);
    const peso = resena.puntuacion - 3;
    if (resena.usuario_id !== usuarioId || !vector || peso === 0) continue;

    for (const [termino, valor] of vector) {
      perfil.set(termino, (perfil.get(termino) ?? 0) + peso * valor);
    }
  }
  return perfil;
}

// Devuelve Map(recetaId → { puntuacion entre 0 y 1, motivo }) para todas las recetas,
// o null si el usuario no tiene ninguna reseña positiva (arranque en frío: se usa SCRUM-98).
export function puntuacionesContenido({ usuarioId, recetas, resenas }) {
  const idf = calcularIdf(recetas);
  const vectores = new Map(recetas.map(receta => [receta.id, vectorTfIdf(receta, idf)]));

  const gustadas = resenas.filter(resena =>
    resena.usuario_id === usuarioId &&
    resena.puntuacion >= 4 &&
    vectores.has(resena.receta_id)
  );
  if (gustadas.length === 0) return null;

  const perfil = perfilUsuario(usuarioId, resenas, vectores);
  // Perfil sin información (catálogo de 1 receta, idf 0, positivas anuladas por negativas).
  if (norma(perfil) === 0) return null;

  const titulos = new Map(recetas.map(receta => [receta.id, receta.titulo]));
  const puntuaciones = new Map();

  for (const receta of recetas) {
    const vector = vectores.get(receta.id);

    // Con reseñas negativas el coseno puede ser negativo: se deja en 0.
    const puntuacion = Math.max(0, similitudCoseno(perfil, vector));
    if (puntuacion === 0) {
      puntuaciones.set(receta.id, { puntuacion, motivo: null });
      continue;
    }

    // Para el motivo: la receta que le gustó que más se parece a esta.
    let parecida = gustadas[0];
    let mejorSimilitud = -1;
    for (const gustada of gustadas) {
      const similitud = similitudCoseno(vector, vectores.get(gustada.receta_id));
      if (similitud > mejorSimilitud) {
        mejorSimilitud = similitud;
        parecida = gustada;
      }
    }

    puntuaciones.set(receta.id, {
      puntuacion,
      motivo: `Se parece a «${titulos.get(parecida.receta_id)}», que valoraste con ${parecida.puntuacion}`,
    });
  }
  return puntuaciones;
} // = SCRUM 51, recomendación por contenido =
