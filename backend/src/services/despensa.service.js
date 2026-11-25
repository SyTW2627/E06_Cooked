import { pool } from '../db.js';

function aIngrediente(fila) {
  return {
    ingredienteId: Number(fila.ingrediente_id),
    nombre: fila.nombre,
    cantidad: fila.cantidad === null ? null : Number(fila.cantidad),
    unidad: fila.unidad,
  };
}

export async function listarDespensa(usuarioId) {
  const resultado = await pool.query(
    `SELECT d.ingrediente_id, i.nombre, d.cantidad, d.unidad
       FROM public.despensa d
       JOIN public.ingredientes i ON i.id = d.ingrediente_id
      WHERE d.usuario_id = $1
      ORDER BY i.nombre`,
    [usuarioId]
  );
  return resultado.rows.map(aIngrediente);
}

// Devuelve null si ya estaba en la despensa.
export async function anadirIngrediente(usuarioId, { ingredienteId, cantidad, unidad }) {
  const resultado = await pool.query(
    `WITH nueva AS (
       INSERT INTO public.despensa (usuario_id, ingrediente_id, cantidad, unidad)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (usuario_id, ingrediente_id) DO NOTHING
       RETURNING ingrediente_id, cantidad, unidad
     )
     SELECT n.ingrediente_id, i.nombre, n.cantidad, n.unidad
       FROM nueva n
       JOIN public.ingredientes i ON i.id = n.ingrediente_id`,
    [usuarioId, ingredienteId, cantidad, unidad]
  );
  return resultado.rows.length === 0 ? null : aIngrediente(resultado.rows[0]);
}

// Reemplaza cantidad y unidad. Devuelve null si no está en la despensa del usuario.
export async function actualizarIngrediente(usuarioId, ingredienteId, { cantidad, unidad }) {
  const resultado = await pool.query(
    `UPDATE public.despensa d
        SET cantidad = $3, unidad = $4
       FROM public.ingredientes i
      WHERE d.usuario_id = $1
        AND d.ingrediente_id = $2
        AND i.id = d.ingrediente_id
      RETURNING d.ingrediente_id, i.nombre, d.cantidad, d.unidad`,
    [usuarioId, ingredienteId, cantidad, unidad]
  );
  return resultado.rows.length === 0 ? null : aIngrediente(resultado.rows[0]);
}

// Devuelve false si no estaba en la despensa del usuario.
export async function quitarIngrediente(usuarioId, ingredienteId) {
  const resultado = await pool.query(
    `DELETE FROM public.despensa
      WHERE usuario_id = $1 AND ingrediente_id = $2`,
    [usuarioId, ingredienteId]
  );
  return resultado.rowCount > 0;
}
