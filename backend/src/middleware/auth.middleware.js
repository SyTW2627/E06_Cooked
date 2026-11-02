import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { verificarTokenAcceso } from '../services/tokens.service.js';

function rechazarSesion(res) {
    return res
        .set('WWW-Authenticate', 'Bearer')
        .status(401)
        .json({
            error: 'Sesión no válida o caducada. Inicia sesión.'
        });
}

export async function requerirAutenticacion(req, res, next) {
    res.set('Cache-Control', 'no-store');

    const cabecera = req.get('Authorization') ?? '';
    const coincidencia = /^Bearer +(\S+)$/i.exec(cabecera);

    if (!coincidencia) {
        return rechazarSesion(res);
    }

    const token = coincidencia[1];
    let datos;

    try {
        datos = verificarTokenAcceso(token);
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            return rechazarSesion(res);
        }

        return next(error);
    }

    try {
        const resultado = await pool.query(
            `SELECT id, correo, nombre_usuario, nombre_visible,
                    avatar_url, creado_en, actualizado_en
             FROM public.usuarios
             WHERE id = $1`,
            [datos.sub]
        );

        const usuario = resultado.rows[0];

        if (!usuario) {
            return rechazarSesion(res);
        }

        req.usuario = usuario;
        req.auth = {
            usuarioId: datos.sub,
            tokenId: datos.jti,
            expiraEn: datos.exp
        };
    } catch (error) {
        return next(error);
    }

    return next();
}