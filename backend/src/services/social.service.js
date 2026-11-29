import { pool } from '../db.js';

export async function buscarUsuarios(usuarioId, texto) {
    const resultado = await pool.query(
        `SELECT u.id, u.nombre_usuario, u.nombre_visible, u.avatar_url,
                a.id AS amistad_id,
                CASE
                    WHEN a.estado = 'aceptada' THEN 'amigo'
                    WHEN a.solicitante_id = $1 THEN 'enviada'
                    WHEN a.destinatario_id = $1 THEN 'recibida'
                    ELSE 'ninguna'
                END AS relacion
         FROM public.usuarios u
         LEFT JOIN public.amistades a
           ON (a.solicitante_id = $1 AND a.destinatario_id = u.id)
           OR (a.destinatario_id = $1 AND a.solicitante_id = u.id)
         WHERE u.id <> $1
           AND (
               strpos(lower(u.nombre_usuario), lower($2)) > 0
               OR strpos(lower(u.nombre_visible), lower($2)) > 0
           )
         ORDER BY u.nombre_usuario, u.id
         LIMIT 20`,
        [usuarioId, texto]
    );

    return resultado.rows;
}

export async function listarAmigos(usuarioId) {
    const resultado = await pool.query(
        `SELECT a.id AS amistad_id,
                u.id, u.nombre_usuario, u.nombre_visible, u.avatar_url,
                a.aceptado_en
         FROM public.amistades a
         JOIN public.usuarios u
           ON u.id = CASE
               WHEN a.solicitante_id = $1 THEN a.destinatario_id
               ELSE a.solicitante_id
           END
         WHERE a.estado = 'aceptada'
           AND (a.solicitante_id = $1 OR a.destinatario_id = $1)
         ORDER BY u.nombre_usuario, u.id`,
        [usuarioId]
    );

    return resultado.rows;
}

// Gestion de las solicitudes de amistad

export async function enviarSolicitud(solicitanteId, destinatarioId) {
    const resultado = await pool.query(
        `INSERT INTO public.amistades (solicitante_id, destinatario_id)
         VALUES ($1, $2)
         RETURNING id, solicitante_id, destinatario_id, estado, creado_en`,
        [solicitanteId, destinatarioId]
    );

    return resultado.rows[0];
}

export async function listarSolicitudes(usuarioId) {
    const resultado = await pool.query(
        `SELECT a.id, a.creado_en,
                u.id AS usuario_id,
                u.nombre_usuario, u.nombre_visible, u.avatar_url,
                CASE
                    WHEN a.destinatario_id = $1 THEN 'recibida'
                    ELSE 'enviada'
                END AS direccion
         FROM public.amistades a
         JOIN public.usuarios u
           ON u.id = CASE
               WHEN a.solicitante_id = $1 THEN a.destinatario_id
               ELSE a.solicitante_id
           END
         WHERE a.estado = 'pendiente'
           AND (a.solicitante_id = $1 OR a.destinatario_id = $1)
         ORDER BY a.creado_en DESC, a.id DESC`,
        [usuarioId]
    );

    return {
        recibidas: resultado.rows.filter(
            fila => fila.direccion === 'recibida'
        ),
        enviadas: resultado.rows.filter(
            fila => fila.direccion === 'enviada'
        )
    };
}

export async function aceptarSolicitud(solicitudId, usuarioId) {
    const resultado = await pool.query(
        `UPDATE public.amistades
         SET estado = 'aceptada',
             aceptado_en = CURRENT_TIMESTAMP
         WHERE id = $1
           AND destinatario_id = $2
           AND estado = 'pendiente'
         RETURNING id, solicitante_id, destinatario_id,
                   estado, creado_en, aceptado_en`,
        [solicitudId, usuarioId]
    );

    return resultado.rows[0];
}

export async function eliminarSolicitudPendiente(solicitudId, usuarioId) {
    const resultado = await pool.query(
        `DELETE FROM public.amistades
         WHERE id = $1
           AND estado = 'pendiente'
           AND (
               solicitante_id = $2
               OR destinatario_id = $2
           )
         RETURNING id`,
        [solicitudId, usuarioId]
    );

    return resultado.rows[0];
}

export async function eliminarAmistad(amistadId, usuarioId) {
    const resultado = await pool.query(
        `DELETE FROM public.amistades
         WHERE id = $1
           AND estado = 'aceptada'
           AND (
               solicitante_id = $2
               OR destinatario_id = $2
           )
         RETURNING id`,
        [amistadId, usuarioId]
    );

    return resultado.rows[0];
}

// Compartir recetas entre amigos

export async function compartirReceta(emisorId, receptorId, recetaId) {
    const resultado = await pool.query(
        `INSERT INTO public.recetas_compartidas
             (emisor_id, receptor_id, receta_id)
         SELECT $1, $2, $3
         FROM public.amistades
         WHERE estado = 'aceptada'
           AND (
               (solicitante_id = $1 AND destinatario_id = $2)
               OR
               (solicitante_id = $2 AND destinatario_id = $1)
           )
         RETURNING id, emisor_id, receptor_id, receta_id, creado_en`,
        [emisorId, receptorId, recetaId]
    );

    return resultado.rows[0];
}

export async function listarRecetasCompartidas(usuarioId, pagina = 1) {
    const porPagina = 10;

    const conteo = await pool.query(
        `SELECT COUNT(*) AS total
         FROM public.recetas_compartidas
         WHERE receptor_id = $1`,
        [usuarioId]
    );

    const total = Number(conteo.rows[0].total);
    const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
    const paginaActual = Math.min(pagina, totalPaginas);
    const desplazamiento = (paginaActual - 1) * porPagina;

    const resultado = await pool.query(
        `SELECT rc.id, rc.receta_id, rc.emisor_id, rc.creado_en,
                r.titulo, r.imagen_url,
                u.nombre_usuario AS emisor_nombre_usuario,
                u.nombre_visible AS emisor_nombre_visible,
                u.avatar_url AS emisor_avatar_url
         FROM public.recetas_compartidas rc
         JOIN public.recetas r ON r.id = rc.receta_id
         JOIN public.usuarios u ON u.id = rc.emisor_id
         WHERE rc.receptor_id = $1
         ORDER BY rc.creado_en DESC, rc.id DESC
         LIMIT $2 OFFSET $3`,
        [usuarioId, porPagina, desplazamiento]
    );

    return {
        recibidas: resultado.rows,
        total,
        pagina: paginaActual,
        total_paginas: totalPaginas,
    };
}

export async function eliminarRecetaCompartida(envioId, usuarioId) {
    const resultado = await pool.query(
        `DELETE FROM public.recetas_compartidas
         WHERE id = $1
           AND receptor_id = $2
         RETURNING id`,
        [envioId, usuarioId]
    );

    return resultado.rows[0];
}