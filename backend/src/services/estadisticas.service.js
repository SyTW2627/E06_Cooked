import { pool } from '../db.js';

export async function obtenerEstadisticasPerfil(usuarioId) {
    const resultado = await pool.query(
        `SELECT
            (
                SELECT COUNT(*)::integer
                FROM public.recetas
                WHERE autor_id = $1
            ) AS recetas_publicadas,
            (
                SELECT COUNT(*)::integer
                FROM public.amistades
                WHERE estado = 'aceptada'
                  AND (
                      solicitante_id = $1
                      OR destinatario_id = $1
                  )
            ) AS amigos,
            (
                SELECT COUNT(*)::integer
                FROM public.resenas
                WHERE usuario_id = $1
            ) AS resenas_publicadas`,
        [usuarioId]
    );

    return resultado.rows[0];
}