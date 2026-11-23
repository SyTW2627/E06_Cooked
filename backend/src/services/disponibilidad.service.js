// calcularDisponibilidad sirve para cualquier lista de recetas (p. ej. la lista de la compra).
import { pool } from '../db.js';
import { cantidadQueFalta } from './unidades.service.js';

function numeroONull(valor) {
  return valor === null ? null : Number(valor);
}

// receta = { id, raciones, ingredientes: [{ ingredienteId, nombre, cantidad, unidad }] }
// despensa = Map(ingredienteId → { cantidad, unidad })
// raciones: las que se quieren cocinar; si no llegan, las de la receta.
export function disponibilidadReceta({ receta, despensa, raciones }) {
  const factor = receta.raciones > 0 && raciones > 0 ? raciones / receta.raciones : 1;
  const tiene = [];
  const faltan = [];

  for (const ingrediente of receta.ingredientes) {
    const enDespensa = despensa.get(ingrediente.ingredienteId);
    if (enDespensa !== undefined) tiene.push(ingrediente.ingredienteId);

    const necesario = {
      cantidad: ingrediente.cantidad === null ? null : ingrediente.cantidad * factor,
      unidad: ingrediente.unidad,
    };
    const falta = cantidadQueFalta(necesario, enDespensa);
    if (falta !== null) {
      faltan.push({ ingredienteId: ingrediente.ingredienteId, nombre: ingrediente.nombre, ...falta });
    }
  }

  const total = receta.ingredientes.length;
  const cobertura = total === 0 ? 1 : (total - faltan.length) / total;
  return { recetaId: receta.id, tieneTodo: faltan.length === 0, tiene, faltan, cobertura };
}

// Copia ordenada: menos faltan, luego más cobertura y por último id.
export function ordenarPorDisponibilidad(lista) {
  return [...lista].sort((a, b) =>
    a.faltan.length - b.faltan.length || b.cobertura - a.cobertura || a.recetaId - b.recetaId
  );
}

export async function cargarDespensa(usuarioId) {
  const resultado = await pool.query(
    `SELECT ingrediente_id, cantidad, unidad
       FROM public.despensa
      WHERE usuario_id = $1`,
    [usuarioId]
  );

  return new Map(resultado.rows.map(fila => [
    Number(fila.ingrediente_id),
    { cantidad: numeroONull(fila.cantidad), unidad: fila.unidad },
  ]));
}

// recetaIds = null carga todo el catálogo; si no, solo esas recetas.
export async function cargarRecetas(recetaIds = null) {
  const parametros = recetaIds === null ? [] : [recetaIds];
  const filtroRecetas = recetaIds === null ? '' : 'WHERE r.id = ANY($1::bigint[])';
  const filtroIngredientes = recetaIds === null ? '' : 'WHERE ri.receta_id = ANY($1::bigint[])';

  const recetas = await pool.query(
    `SELECT r.id, r.titulo, r.imagen_url, r.tiempo_preparacion_min, r.dificultad,
            r.valoracion_media, r.num_resenas, n.kcal_racion, r.raciones
       FROM public.recetas r
       LEFT JOIN public.recetas_nutricion n ON n.receta_id = r.id
       ${filtroRecetas}
      ORDER BY r.id`,
    parametros
  );

  const ingredientes = await pool.query(
    `SELECT ri.receta_id, ri.ingrediente_id, i.nombre, ri.cantidad, ri.unidad
       FROM public.receta_ingredientes ri
       JOIN public.ingredientes i ON i.id = ri.ingrediente_id
       ${filtroIngredientes}
      ORDER BY ri.receta_id, i.nombre`,
    parametros
  );

  return recetas.rows.map(fila => {
    const id = Number(fila.id);
    return {
      id,
      titulo: fila.titulo,
      imagen_url: fila.imagen_url,
      tiempo_preparacion_min: numeroONull(fila.tiempo_preparacion_min),
      dificultad: fila.dificultad,
      valoracion_media: Number(fila.valoracion_media),
      num_resenas: Number(fila.num_resenas),
      kcal_racion: numeroONull(fila.kcal_racion),
      raciones: numeroONull(fila.raciones),
      ingredientes: ingredientes.rows
        .filter(ing => Number(ing.receta_id) === id)
        .map(ing => ({
          ingredienteId: Number(ing.ingrediente_id),
          nombre: ing.nombre,
          cantidad: numeroONull(ing.cantidad),
          unidad: ing.unidad,
        })),
    };
  });
}

// Disponibilidad de una lista de recetas (o de todo el catálogo), sin filtrar ni ordenar.
export async function calcularDisponibilidad(usuarioId, { recetaIds = null, raciones } = {}) {
  const recetas = await cargarRecetas(recetaIds);
  const despensa = await cargarDespensa(usuarioId);
  return recetas.map(receta => disponibilidadReceta({ receta, despensa, raciones }));
}

export async function recetasQueAprovechanDespensa(usuarioId, { raciones } = {}) {
  const recetas = await cargarRecetas();
  const despensa = await cargarDespensa(usuarioId);

  const aprovechan = recetas
    .map(receta => ({ receta, disponibilidad: disponibilidadReceta({ receta, despensa, raciones }) }))
    .filter(({ disponibilidad }) => disponibilidad.tiene.length > 0);

  const porId = new Map(aprovechan.map(({ receta }) => [receta.id, receta]));
  const ordenadas = ordenarPorDisponibilidad(aprovechan.map(({ disponibilidad }) => disponibilidad));

  return ordenadas.map(disponibilidad => {
    const receta = porId.get(disponibilidad.recetaId);
    return {
      id: receta.id,
      titulo: receta.titulo,
      imagen_url: receta.imagen_url,
      tiempo_preparacion_min: receta.tiempo_preparacion_min,
      dificultad: receta.dificultad,
      valoracion_media: receta.valoracion_media,
      num_resenas: receta.num_resenas,
      kcal_racion: receta.kcal_racion,
      tieneTodo: disponibilidad.tieneTodo,
      tiene: disponibilidad.tiene,
      faltan: disponibilidad.faltan,
      cobertura: disponibilidad.cobertura,
    };
  });
}
