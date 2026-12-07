import { Router } from 'express';
import argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { pool } from '../db.js';
import { enviarCorreoRecuperacion } from '../services/correo.service.js';

const router = Router();

const MINUTOS_VALIDEZ = 30;

function hashearToken(token) {
    return createHash('sha256').update(token).digest('hex');
}

router.post('/recuperar-password', async (req, res, next) => {
    res.set('Cache-Control', 'no-store');

    const { correo } = req.body ?? {};

    if (typeof correo !== 'string') {
        return res.status(400).json({ error: 'El correo es obligatorio.' });
    }

    const correoNormalizado = correo.trim().toLowerCase();

    if (
        correoNormalizado.length > 255 ||
        !/^[^\s@]+@[^.\s@]+(?:\.[^.\s@]+)+$/.test(correoNormalizado)
    ) {
        return res.status(400).json({ error: 'Introduce un correo válido.' });
    }

    // Misma respuesta exista o no el correo (evita enumerar usuarios).
    const respuestaGenerica = {
        message:
            'Si existe una cuenta con ese correo, te hemos enviado un enlace para restablecer tu contraseña.'
    };

    try {
        const resultado = await pool.query(
            `SELECT id, correo FROM public.usuarios
             WHERE lower(correo) = $1
             LIMIT 1`,
            [correoNormalizado]
        );

        const usuario = resultado.rows[0];

        if (!usuario) {
            return res.status(200).json(respuestaGenerica);
        }

        const token = randomBytes(32).toString('hex');

        // Un solo enlace válido por usuario: borramos los anteriores sin usar.
        await pool.query(
            `DELETE FROM public.tokens_recuperacion
             WHERE usuario_id = $1 AND usado_en IS NULL`,
            [usuario.id]
        );

        await pool.query(
            `INSERT INTO public.tokens_recuperacion (usuario_id, token_hash, expira_en)
             VALUES ($1, $2, now() + make_interval(mins => $3))`,
            [usuario.id, hashearToken(token), MINUTOS_VALIDEZ]
        );

        const enlace = `${process.env.FRONTEND_URL}/restablecer-password?token=${token}`;

        // No esperamos al correo, para que la respuesta tarde igual exista o no el usuario.
        enviarCorreoRecuperacion(usuario.correo, enlace).catch((err) =>
            console.error('Error enviando el correo de recuperación:', err)
        );

        return res.status(200).json(respuestaGenerica);
    } catch (error) {
        return next(error);
    }
});

router.post('/restablecer-password', async (req, res, next) => {
    res.set('Cache-Control', 'no-store');

    const { token, contrasena_nueva } = req.body ?? {};

    if (typeof token !== 'string' || typeof contrasena_nueva !== 'string') {
        return res.status(400).json({
            error: 'El token y la nueva contraseña son obligatorios.'
        });
    }

    const mensajeInvalido = 'El enlace no es válido o ha caducado.';

    if (!/^[a-f0-9]{64}$/.test(token)) {
        return res.status(400).json({ error: mensajeInvalido });
    }

    const longitud = [...contrasena_nueva].length;

    if (longitud < 5 || longitud > 18) {
        return res.status(400).json({
            error: 'La nueva contraseña debe tener entre 5 y 18 caracteres.'
        });
    }

    const cliente = await pool.connect();

    try {
        await cliente.query('BEGIN');

        // Bloqueamos la fila para que el mismo enlace no se use dos veces a la vez.
        const resultado = await cliente.query(
            `SELECT id, usuario_id
             FROM public.tokens_recuperacion
             WHERE token_hash = $1
               AND usado_en IS NULL
               AND expira_en > now()
             FOR UPDATE`,
            [hashearToken(token)]
        );

        const registro = resultado.rows[0];

        if (!registro) {
            await cliente.query('ROLLBACK');
            return res.status(400).json({ error: mensajeInvalido });
        }

        const nuevoHash = await argon2.hash(contrasena_nueva, {
            type: argon2.argon2id
        });

        // version_sesion + 1 cierra todas las sesiones abiertas.
        await cliente.query(
            `UPDATE public.usuarios
             SET contrasena_hash = $1,
                 version_sesion = version_sesion + 1,
                 actualizado_en = CURRENT_TIMESTAMP
             WHERE id = $2`,
            [nuevoHash, registro.usuario_id]
        );

        await cliente.query(
            `UPDATE public.tokens_recuperacion SET usado_en = now() WHERE id = $1`,
            [registro.id]
        );

        // Cualquier otro enlace pendiente de ese usuario deja de valer.
        await cliente.query(
            `DELETE FROM public.tokens_recuperacion
             WHERE usuario_id = $1 AND usado_en IS NULL`,
            [registro.usuario_id]
        );

        await cliente.query('COMMIT');

        return res.status(200).json({
            message: 'Contraseña actualizada correctamente. Inicia sesión.'
        });
    } catch (error) {
        await cliente.query('ROLLBACK').catch(() => {});
        return next(error);
    } finally {
        cliente.release();
    }
});

export default router;