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
  const { tiempoMax, kcalMax, categoria, proteinasMin, hidratosMax, grasasMax } = filtros;

  if (receta.autor_id === usuarioId) return false;
  if (resenadas.has(receta.id)) return false;
  if (receta.ingredientes.some(id => excluidos.includes(id))) return false;
  if (tiempoMax != null && (receta.tiempo_preparacion_min == null || receta.tiempo_preparacion_min > tiempoMax)) return false;
  if (kcalMax != null && (receta.kcal_racion == null || receta.kcal_racion > kcalMax)) return false;
  if (proteinasMin != null && (receta.proteinas_racion == null || receta.proteinas_racion < proteinasMin)) return false;
  if (hidratosMax != null && (receta.hidratos_racion == null || receta.hidratos_racion > hidratosMax)) return false;
  if (grasasMax != null && (receta.grasas_racion == null || receta.grasas_racion > grasasMax)) return false;
  if (categoria != null && !receta.categorias.includes(categoria)) return false;
  return true;
}

function motivoPopularidad(receta) {
  if (receta.num_resenas === 0) return 'Receta nueva, todavía sin reseñas';
  const media = String(Number(receta.valoracion_media.toFixed(1))).replace('.', ',');
  const resenas = receta.num_resenas === 1 ? 'reseña' : 'reseñas';
  return `Popular en Cooked: ${media} de media en ${receta.num_resenas} ${resenas}`;
}

// = SCRUM 98, recomendaciones sin historial =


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

// = SCRUM 99, filtrado colaborativo =
// Basado en usuarios: se buscan los usuarios con gustos parecidos (vecinos), se predice la nota a las recetas que el usuario aún no ha reseñado.

// Reseñas por ambos necesarias para comparar dos usuarios.
export const MINIMO_EN_COMUN = 2;

// Nº máximo de vecinos que se usan para predecir.
export const K_VECINOS = 5;

const MOTIVO_COLABORATIVO = 'A usuarios con gustos parecidos a los tuyos les gustó esta receta';

// Map(usuarioId -> Map(recetaId -> puntuación − 3)).
export function valoracionesPorUsuario(resenas, idsCatalogo) {
  const porUsuario = new Map();
  for (const resena of resenas) {
    if (!idsCatalogo.has(resena.receta_id)) continue;
    if (!porUsuario.has(resena.usuario_id)) porUsuario.set(resena.usuario_id, new Map());
    porUsuario.get(resena.usuario_id).set(resena.receta_id, resena.puntuacion - 3);
  }
  return porUsuario;
}

// Coseno entre dos usuarios usando recetas que han reseñado ambos.
export function similitudUsuarios(a, b) {
  const comunesA = new Map();
  const comunesB = new Map();
  for (const [recetaId, valor] of a) {
    if (b.has(recetaId)) {
      comunesA.set(recetaId, valor);
      comunesB.set(recetaId, b.get(recetaId));
    }
  }
  if (comunesA.size < MINIMO_EN_COMUN) return 0;
  return similitudCoseno(comunesA, comunesB);
}

// Devuelve Map(recetaId -> { puntuacion entre 0 y 1, motivo }) para todas las recetas,
export function puntuacionesColaborativo({ usuarioId, recetas, resenas }) {
  const valoraciones = valoracionesPorUsuario(resenas, new Set(recetas.map(receta => receta.id)));
  const mias = valoraciones.get(usuarioId);
  if (!mias) return null;

  const vecinos = [];
  for (const [otroId, suyas] of valoraciones) {
    if (otroId === usuarioId) continue;
    const similitud = similitudUsuarios(mias, suyas);
    if (similitud > 0) vecinos.push({ otroId, suyas, similitud });
  }
  vecinos.sort((a, b) => b.similitud - a.similitud || a.otroId - b.otroId);
  const cercanos = vecinos.slice(0, K_VECINOS);

  const puntuaciones = new Map();
  let hayPrediccion = false;

  for (const receta of recetas) {
    // Las recetas que el usuario ya reseñó no se predicen.
    let suma = 0;
    let sumaSimilitudes = 0;
    if (!mias.has(receta.id)) {
      for (const vecino of cercanos) {
        if (!vecino.suyas.has(receta.id)) continue;
        suma += vecino.similitud * vecino.suyas.get(receta.id);
        sumaSimilitudes += vecino.similitud;
      }
    }

    const p = sumaSimilitudes === 0 ? 0 : suma / sumaSimilitudes;

    const puntuacion = Math.max(0, p) / 2;
    if (puntuacion > 0) hayPrediccion = true;

    puntuaciones.set(receta.id, {
      puntuacion,
      motivo: puntuacion > 0 ? MOTIVO_COLABORATIVO : null,
    });
  }
  return hayPrediccion ? puntuaciones : null;
} // = SCRUM 99, filtrado colaborativo =


// = SCRUM 100, combinación de métodos =

// Pesos de cada método.
// Contenido: compara el parecido de las recetas (ingredientes y categorias) que no ha interactuado con las que el usuario valoró bien.(TF-IDF)
// Popularidad: valoración media de todos los usuarios, el número de reseñas influye. (media ajustada por el num de reseñas )
// Colaborativo: lo que valoraron usuarios con gustos parecidos a los del usuario. (similitud del coseno entre usuarios)
export const PESOS = { contenido: 0.5, popularidad: 0.3, colaborativo: 0.2 };

export const UMBRAL_MOTIVO_PERSONAL = 0.1;

// prioriza el motivo de los metodos de contenido o colaborativo para que la recomendación sea más personalizada
// si ninguno llega al UMBRAL_MOTIVO_PERSONAL se usa el de popularidad.
export function elegirMotivo(metodos) {
  let motivo = metodos.popularidad.motivo;
  let mayorAporte = -1;
  for (const nombre of ['contenido', 'colaborativo']) {
    const metodo = metodos[nombre];
    if (!metodo || metodo.puntuacion < UMBRAL_MOTIVO_PERSONAL) continue;
    const aporte = PESOS[nombre] * metodo.puntuacion;
    if (aporte > mayorAporte) {
      mayorAporte = aporte;
      motivo = metodo.motivo;
    }
  }
  return motivo;
}

// Cada elemento: { receta, metodos, aportes, puntuacion, motivo }.
export function desglosarRecomendaciones({
  usuarioId,
  recetas,
  resenas,
  preferencias = {},
  filtros = {},
}) {
  const resenadas = new Set(
    resenas.filter(r => r.usuario_id === usuarioId).map(r => r.receta_id)
  );
  const C = mediaGlobal(recetas);
  const favoritas = preferencias.categorias_favoritas ?? [];

  // Contenido  usa las reseñas del usuario;
  // colaborativo usa las reseñas de todos.
  const contenido = puntuacionesContenido({ usuarioId, recetas, resenas });
  const colaborativo = puntuacionesColaborativo({ usuarioId, recetas, resenas });

  // Denominador fijo para este usuario: solo los métodos con señal.
  let sumaPesos = PESOS.popularidad;
  if (contenido) sumaPesos += PESOS.contenido;
  if (colaborativo) sumaPesos += PESOS.colaborativo;

  return recetas
    // Los filtros y exclusiones primero
    .filter(receta => esCandidata(receta, usuarioId, resenadas, preferencias, filtros))
    .map(receta => {
      const esFavorita = receta.categorias.some(id => favoritas.includes(id));
      const popularidad =
        puntuacionPopularidad(receta.num_resenas, receta.valoracion_media, MINIMO_VOTOS, C) +
        (esFavorita ? BONUS_CATEGORIA_FAVORITA : 0);

      const metodos = {
        contenido: contenido ? contenido.get(receta.id) : null,
        popularidad: {
          puntuacion: Math.min(1, popularidad / 5),
          motivo: esFavorita ? 'Coincide con tu categoría favorita' : motivoPopularidad(receta),
        },
        colaborativo: colaborativo ? colaborativo.get(receta.id) : null,
      };

      // Aporte de cada método = peso * puntuación.
      const aportes = {};
      let suma = 0;
      for (const [nombre, metodo] of Object.entries(metodos)) {
        if (!metodo) continue;
        aportes[nombre] = PESOS[nombre] * metodo.puntuacion;
        suma += aportes[nombre];
      }

      return { receta, metodos, aportes, puntuacion: suma / sumaPesos, motivo: elegirMotivo(metodos) };
    })
    .sort((a, b) =>
      b.puntuacion - a.puntuacion ||
      b.receta.num_resenas - a.receta.num_resenas ||
      a.receta.id - b.receta.id
    );
}

// Devuelve [{ recetaId, puntuacion 0–1, afinidad 0–100, motivo }], de mejor a peor.
export function recomendar({ limite = 6, ...datos }) {
  return desglosarRecomendaciones(datos)
    .slice(0, limite)
    .map(({ receta, puntuacion, motivo }) => ({
      recetaId: receta.id,
      puntuacion: Math.round(puntuacion * 100) / 100,
      afinidad: Math.round(puntuacion * 100),
      motivo,
    }));
} // = SCRUM 100, combinación de métodos =



export function afinidadReceta({ usuarioId, recetaId, recetas, resenas, preferencias = {} }) {
  const receta = recetas.find(r => r.id === recetaId);
  if (!receta) return null;
  if (receta.autor_id === usuarioId) return { estado: 'propia' };

  const suya = resenas.find(r => r.usuario_id === usuarioId && r.receta_id === recetaId);
  if (suya) return { estado: 'resenada', puntuacion: suya.puntuacion };

  const excluidos = preferencias.ingredientes_excluidos ?? [];
  if (receta.ingredientes.some(id => excluidos.includes(id))) return { estado: 'excluida' };

  const elemento = desglosarRecomendaciones({ usuarioId, recetas, resenas, preferencias })
    .find(e => e.receta.id === recetaId);

  const personalizada =
    elemento.metodos.contenido != null ||
    elemento.metodos.colaborativo != null ||
    (preferencias.categorias_favoritas ?? []).length > 0;

  const desglose = {};
  for (const nombre of ['contenido', 'popularidad', 'colaborativo']) {
    const metodo = elemento.metodos[nombre];
    desglose[nombre] = metodo == null
      ? null
      : { puntuacion: Math.round(metodo.puntuacion * 100), peso: PESOS[nombre] };
  }

  return {
    estado: 'calculada',
    afinidad: Math.round(elemento.puntuacion * 100),
    motivo: elemento.motivo,
    personalizada,
    desglose,
  };
} 
