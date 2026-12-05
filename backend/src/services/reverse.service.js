import { desglosarRecomendaciones } from './recomendador.service.js';


export const NUTRIENTES = [
  'kcal_racion',
  'proteinas_racion',
  'hidratos_racion',
  'grasas_racion',
  'azucares_racion',
];


export function calcularSimilitudNutricional(receta, objetivos) {
  let sumaSimilitud = 0;
  let nutrientesEvaluados = 0;

  for (const nutriente of NUTRIENTES) {
    const objetivo = objetivos[nutriente];


    if (objetivo == null) continue;

    const valor = receta[nutriente];

    nutrientesEvaluados++;


    if (valor == null) continue;


    const diferencia = Math.abs(valor - objetivo);
    const referencia = Math.max(valor, objetivo, 1);

    const similitud = 1 - diferencia / referencia;

    sumaSimilitud += similitud;
  }


  if (nutrientesEvaluados === 0) return 0;

  return sumaSimilitud / nutrientesEvaluados;
}


export const PESO_NUTRICIONAL = 0.7;
export const PESO_AFINIDAD = 0.3;


export function recomendarReverse({
  usuarioId,
  recetas,
  resenas,
  preferencias = {},
  filtros = {},
  objetivos = {},
  limite = 6,
}) {
  const recomendaciones = desglosarRecomendaciones({
    usuarioId,
    recetas,
    resenas,
    preferencias,
    filtros,
  });

  return recomendaciones
    .map(({ receta, puntuacion, motivo }) => {
      const similitudNutricional =
        calcularSimilitudNutricional(receta, objetivos);

      const puntuacionFinal =
        PESO_NUTRICIONAL * similitudNutricional +
        PESO_AFINIDAD * puntuacion;

      return {
        recetaId: receta.id,
        puntuacion: puntuacionFinal,
        afinidad: Math.round(puntuacion * 100),
        similitudNutricional: Math.round(similitudNutricional * 100),
        compatibilidad: Math.round(puntuacionFinal * 100),
        motivo,
      };
    })
    .sort((a, b) =>
      b.puntuacion - a.puntuacion ||
      a.recetaId - b.recetaId
    )
    .slice(0, limite);
}