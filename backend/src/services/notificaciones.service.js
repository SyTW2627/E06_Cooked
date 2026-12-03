import { pool } from '../db.js';


export const LIMITE_NOTIFICACIONES = 20;


const AVISOS = `
  WITH referencia AS (
    SELECT COALESCE(v.vistas_en, u.creado_en) AS desde
    FROM public.usuarios u
    LEFT JOIN public.notificaciones_vistas v ON v.usuario_id = u.id
    WHERE u.id = $1
  ),
  avisos AS (
    -- a) Reseñas de otros en mis recetas (editar una reseña no cambia creado_en).
    SELECT 'resena' AS tipo, re.id, re.creado_en AS fecha,
           re.usuario_id AS otro_usuario_id,
           r.id AS receta_id, r.titulo AS receta_titulo
    FROM public.resenas re
    JOIN public.recetas r ON r.id = re.receta_id
    WHERE r.autor_id IS NOT NULL
      AND r.autor_id = $1
      AND re.usuario_id <> $1

    UNION ALL

    -- b) Solicitudes de amistad recibidas y aún pendientes.
    SELECT 'solicitud', a.id, a.creado_en, a.solicitante_id, NULL, NULL
    FROM public.amistades a
    WHERE a.destinatario_id = $1
      AND a.estado = 'pendiente'

    UNION ALL

    -- c) Recetas que me han compartido (las que quité de recibidas ya no existen).
    SELECT 'receta_compartida', rc.id, rc.creado_en, rc.emisor_id,
           r.id, r.titulo
    FROM public.recetas_compartidas rc
    JOIN public.recetas r ON r.id = rc.receta_id
    WHERE rc.receptor_id = $1
      AND rc.emisor_id <> $1
  )`;

export async function listarNotificaciones(usuarioId, limite = LIMITE_NOTIFICACIONES) {
  const resultado = await pool.query(
    `${AVISOS}
  SELECT av.tipo, av.id, av.fecha, av.receta_id, av.receta_titulo,
         u.id AS usuario_id, u.nombre_visible, u.avatar_url,
         av.fecha <= ref.desde AS leida
  FROM avisos av
  CROSS JOIN referencia ref
  JOIN public.usuarios u ON u.id = av.otro_usuario_id
  ORDER BY av.fecha DESC, av.tipo, av.id DESC
  LIMIT $2`,
    [usuarioId, limite]
  );

  return resultado.rows;
}

export async function contarNoLeidas(usuarioId) {
  const resultado = await pool.query(
    `${AVISOS}
  SELECT COUNT(*)::int AS total
  FROM avisos av
  CROSS JOIN referencia ref
  WHERE av.fecha > ref.desde`,
    [usuarioId]
  );

  return resultado.rows[0]?.total ?? 0;
}

// abrir la campana marca todo como leido
export async function marcarLeidas(usuarioId) {
  await pool.query(
    `INSERT INTO public.notificaciones_vistas (usuario_id, vistas_en)
     VALUES ($1, CURRENT_TIMESTAMP)
     ON CONFLICT (usuario_id) DO UPDATE SET vistas_en = EXCLUDED.vistas_en`,
    [usuarioId]
  );
}
