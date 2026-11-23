
// mismas opciones que ofrece el formulario de recetas.
export const UNIDADES = ['g', 'kg', 'ml', 'l', 'cda', 'cdta', 'ud'];

export const ML_POR_CDA = 15;
export const ML_POR_CDTA = 5;


const CONVERSIONES = {
  g: { magnitud: 'masa', factor: 1 },
  kg: { magnitud: 'masa', factor: 1000 },
  ml: { magnitud: 'volumen', factor: 1 },
  l: { magnitud: 'volumen', factor: 1000 },
  cda: { magnitud: 'volumen', factor: ML_POR_CDA },
  cdta: { magnitud: 'volumen', factor: ML_POR_CDTA },
};

function redondear(numero) {
  return Math.round(numero * 100) / 100;
}


export function normalizarUnidad(unidad) {
  if (typeof unidad !== 'string') return null;
  const limpia = unidad.trim().toLowerCase();
  return limpia === '' ? null : limpia;
}

export function esUnidadValida(unidad) {
  return UNIDADES.includes(normalizarUnidad(unidad));
}

// Compatibles: la misma unidad oficial, o dos convertibles de la misma magnitud.
export function sonCompatibles(a, b) {
  const unidadA = normalizarUnidad(a);
  const unidadB = normalizarUnidad(b);
  if (!esUnidadValida(unidadA) || !esUnidadValida(unidadB)) return false;
  if (unidadA === unidadB) return true;

  const conversionA = CONVERSIONES[unidadA];
  const conversionB = CONVERSIONES[unidadB];
  return conversionA !== undefined && conversionB !== undefined && conversionA.magnitud === conversionB.magnitud;
}


export function convertir(cantidad, desde, hacia) {
  if (!Number.isFinite(cantidad) || !sonCompatibles(desde, hacia)) return null;

  const unidadDesde = normalizarUnidad(desde);
  const unidadHacia = normalizarUnidad(hacia);
  if (unidadDesde === unidadHacia) return cantidad;

  return (cantidad * CONVERSIONES[unidadDesde].factor) / CONVERSIONES[unidadHacia].factor;
}

// a + b, en la unidad de a
export function sumar(a, b) {
  const otra = convertir(b?.cantidad, b?.unidad, a?.unidad);
  if (otra === null || !Number.isFinite(a?.cantidad)) return null;
  return { cantidad: redondear(a.cantidad + otra), unidad: normalizarUnidad(a.unidad) };
}

// a − b, en la unidad de a
export function restar(a, b) {
  const otra = convertir(b?.cantidad, b?.unidad, a?.unidad);
  if (otra === null || !Number.isFinite(a?.cantidad)) return null;
  return { cantidad: redondear(a.cantidad - otra), unidad: normalizarUnidad(a.unidad) };
}

// Lo que falta de un ingrediente de la receta, en la unidad de la receta, o null si no falta nada.
export function cantidadQueFalta(necesario, enDespensa) {
  // Receta sin cantidad ("al gusto") o con cantidad 0: nunca falta, esté o no en la despensa (decisión: es prescindible)
  if (!(Number.isFinite(necesario?.cantidad) && necesario.cantidad > 0)) return null;

  // No está en la despensa: falta todo.
  if (enDespensa == null) {
    return { cantidad: redondear(necesario.cantidad), unidad: normalizarUnidad(necesario.unidad) };
  }

  const diferencia = restar(necesario, enDespensa);
  if (diferencia === null || diferencia.cantidad <= 0) return null;
  return diferencia;
}
