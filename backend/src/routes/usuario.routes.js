import { Router } from 'express';
import {pool} from '../db.js';
import argon2 from 'argon2';
import { listarMisResenas } from '../services/resenas.service.js';

import {
    recibirAvatar,
    guardarAvatar
} from '../middleware/avatar.middleware.js';


import {
    requerirAutenticacion
} from '../middleware/auth.middleware.js';


import {
    obtenerEstadisticasPerfil
} from '../services/estadisticas.service.js';

const router = Router();

function validarCamposPerfil(datos) {
    if (
        datos === null ||
        typeof datos !== 'object' ||
        Array.isArray(datos)
    ) {
        return 'Debes enviar un objeto JSON con los datos del perfil.';
    }

    const camposPermitidos = [
        'nombre_visible',
        'nombre_usuario',
        'avatar_url'
    ];

    const camposRecibidos = Object.keys(datos);

    if (camposRecibidos.length === 0) {
        return 'Debes indicar al menos un campo para modificar.';
    }

    const hayCamposNoPermitidos = camposRecibidos.some(
        campo => !camposPermitidos.includes(campo)
    );

    if (hayCamposNoPermitidos) {
        return 'Solo puedes modificar el nombre visible, el nombre de usuario y la foto.';
    }

    return null;
}

function prepararCambiosPerfil(datos) {
    const errorCampos = validarCamposPerfil(datos);

    if (errorCampos) {
        return { error: errorCampos };
    }

    const cambios = {};

    if (Object.hasOwn(datos, 'nombre_visible')) {
        if (typeof datos.nombre_visible !== 'string') {
            return { error: 'El nombre visible debe ser un texto.' };
        }

        const nombreVisible = datos.nombre_visible.trim();

        if (nombreVisible.length === 0 || nombreVisible.length > 100) {
            return {
                error: 'El nombre visible debe tener entre 1 y 100 caracteres.'
            };
        }

        cambios.nombre_visible = nombreVisible;
    }

    if (Object.hasOwn(datos, 'nombre_usuario')) {
        if (typeof datos.nombre_usuario !== 'string') {
            return { error: 'El nombre de usuario debe ser un texto.' };
        }

        const nombreUsuario = datos.nombre_usuario.trim().toLowerCase();

        if (!/^[a-z0-9_.-]{3,50}$/.test(nombreUsuario)) {
            return {
                error: 'El nombre de usuario debe tener entre 3 y 50 caracteres: letras sin tildes, números, puntos, guiones o guiones bajos.'
            };
        }

        cambios.nombre_usuario = nombreUsuario;
    }

    if (Object.hasOwn(datos, 'avatar_url')) {
        if (datos.avatar_url === null) {
            cambios.avatar_url = null;
        } else {
            if (
                typeof datos.avatar_url !== 'string' ||
                datos.avatar_url.trim().length > 2048
            ) {
                return {
                    error: 'La foto debe ser una URL de hasta 2048 caracteres.'
                };
            }

            let url;

            try {
                url = new URL(datos.avatar_url.trim());
            } catch {
                return { error: 'Introduce una URL válida para la foto.' };
            }

            if (
                !['http:', 'https:'].includes(url.protocol) ||
                url.username ||
                url.password
            ) {
                return {
                    error: 'La URL de la foto debe usar http o https y no incluir credenciales.'
                };
            }

            cambios.avatar_url = url.href;
        }
    }

    return { cambios };
}

router.get('/me', requerirAutenticacion, (req, res) => {
    return res.status(200).json({
        usuario: req.usuario
    });
});


router.get(
    '/me/estadisticas',
    requerirAutenticacion,
    async (req, res, next) => {
        try {
            const estadisticas = await obtenerEstadisticasPerfil(
                req.usuario.id
            );

            return res.status(200).json({
                estadisticas
            });
        } catch (error) {
            return next(error);
        }
    }
);

// Listar reseñas del usuario autenticado
router.get(
    '/me/resenas',
    requerirAutenticacion,
    async (req, res, next) => {
        const paginaTexto = req.query.pagina ?? '1';
        const limiteTexto = req.query.limite ?? '5';

        const esEnteroPositivo = valor =>
            typeof valor === 'string' &&
            /^[1-9]\d*$/.test(valor) &&
            Number.isSafeInteger(Number(valor));

        if (
            !esEnteroPositivo(paginaTexto) ||
            !esEnteroPositivo(limiteTexto)
        ) {
            return res.status(400).json({
                error: 'La página y el límite deben ser enteros positivos.'
            });
        }

        const pagina = Number(paginaTexto);
        const limite = Math.min(Number(limiteTexto), 50);

        if (!Number.isSafeInteger((pagina - 1) * limite)) {
            return res.status(400).json({
                error: 'La página solicitada es demasiado grande.'
            });
        }

        try {
            const resultado = await listarMisResenas(
                req.usuario.id,
                pagina,
                limite
            );

            return res.status(200).json(resultado);
        } catch (error) {
            return next(error);
        }
    }
);

router.patch('/me', requerirAutenticacion, async (req, res, next) => {
    const validacion = prepararCambiosPerfil(req.body);

    if (validacion.error) {
        return res.status(400).json({
            error: validacion.error
        });
    }

    const cambios = validacion.cambios;
    const campos = Object.keys(cambios);
    const valores = Object.values(cambios);

    const asignaciones = campos.map(
        (campo, indice) => `${campo} = $${indice + 1}`
    );

    // La identidad procede del JWT, no del cuerpo de la petición.
    valores.push(req.usuario.id);

    try {
        const resultado = await pool.query(
            `UPDATE public.usuarios
             SET ${asignaciones.join(', ')},
                 actualizado_en = CURRENT_TIMESTAMP
             WHERE id = $${valores.length}
             RETURNING id, correo, nombre_usuario, nombre_visible,
                       avatar_url, creado_en, actualizado_en`,
            valores
        );

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                error: 'No se ha encontrado tu perfil.'
            });
        }

        return res.status(200).json({
            message: 'Perfil actualizado correctamente',
            usuario: resultado.rows[0]
        });
    } catch (error) {
        if (
            error.code === '23505' &&
            error.constraint === 'uq_usuarios_nombre_usuario'
        ) {
            return res.status(409).json({
                error: 'El nombre de usuario ya está registrado.'
            });
        }

        return next(error);
    }
});

router.patch('/me/contrasena', requerirAutenticacion, async (req, res, next) => {
    const datos = req.body;

    if (
        !datos ||
        typeof datos !== 'object' ||
        Array.isArray(datos) ||
        Object.keys(datos).some(
            campo => !['contrasena_actual', 'contrasena_nueva'].includes(campo)
        )
    ) {
        return res.status(400).json({
            error: 'Envía únicamente contrasena_actual y contrasena_nueva.'
        });
    }

    const { contrasena_actual, contrasena_nueva } = datos;

    if (
        typeof contrasena_actual !== 'string' ||
        typeof contrasena_nueva !== 'string'
    ) {
        return res.status(400).json({
            error: 'La contraseña actual y la nueva son obligatorias.'
        });
    }

    const longitudActual = [...contrasena_actual].length;
    const longitudNueva = [...contrasena_nueva].length;

    if (longitudActual < 1 || longitudActual > 128) {
        return res.status(400).json({
            error: 'La contraseña actual debe tener entre 1 y 128 caracteres.'
        });
    }

    if (longitudNueva < 5 || longitudNueva > 18) {
        return res.status(400).json({
            error: 'La nueva contraseña debe tener entre 5 y 18 caracteres.'
        });
    }

    try {
        const resultado = await pool.query(
            `SELECT contrasena_hash, version_sesion
             FROM public.usuarios
             WHERE id = $1`,
            [req.usuario.id]
        );

        const usuario = resultado.rows[0];

        if (
            !usuario ||
            usuario.version_sesion !== req.auth.versionSesion
        ) {
            return res
                .set('WWW-Authenticate', 'Bearer')
                .status(401)
                .json({ error: 'La sesión ya no es válida. Inicia sesión.' });
        }

        const actualCorrecta = await argon2.verify(
            usuario.contrasena_hash,
            contrasena_actual
        );

        if (!actualCorrecta) {
            return res.status(403).json({
                error: 'La contraseña actual no es correcta.'
            });
        }

        if (contrasena_actual === contrasena_nueva) {
            return res.status(400).json({
                error: 'La nueva contraseña debe ser diferente de la actual.'
            });
        }

        const nuevoHash = await argon2.hash(contrasena_nueva, {
            type: argon2.argon2id
        });

        const actualizacion = await pool.query(
            `UPDATE public.usuarios
             SET contrasena_hash = $1,
                 version_sesion = version_sesion + 1,
                 actualizado_en = CURRENT_TIMESTAMP
             WHERE id = $2
               AND version_sesion = $3
               AND contrasena_hash = $4
             RETURNING id`,
            [
                nuevoHash,
                req.usuario.id,
                req.auth.versionSesion,
                usuario.contrasena_hash
            ]
        );

        if (actualizacion.rows.length === 0) {
            return res
                .set('WWW-Authenticate', 'Bearer')
                .status(401)
                .json({
                    error: 'La cuenta ha cambiado durante la operación. Inicia sesión de nuevo.'
                });
        }

        return res.status(200).json({
            message: 'Contraseña actualizada correctamente. Inicia sesión de nuevo.'
        });
    } catch (error) {
        return next(error);
    }
});

// Carga de imagen de avatar
router.post(
    '/me/avatar',
    requerirAutenticacion,
    recibirAvatar,
    guardarAvatar,
    async (req, res, next) => {
        const avatarUrl = `/api/usuario/${req.usuario.id}/avatar`;

        try {
            const resultado = await pool.query(
                `UPDATE public.usuarios
                 SET avatar_datos = $1,
                     avatar_url = $2,
                     actualizado_en = CURRENT_TIMESTAMP
                 WHERE id = $3
                 RETURNING id, correo, nombre_usuario, nombre_visible,
                           avatar_url, creado_en, actualizado_en`,
                [
                    req.avatarGuardado.datos,
                    avatarUrl,
                    req.usuario.id
                ]
            );

            if (resultado.rows.length === 0) {
                return res.status(404).json({
                    error: 'No se ha encontrado tu perfil.'
                });
            }

            return res.status(200).json({
                message: 'Avatar actualizado correctamente.',
                usuario: resultado.rows[0]
            });
        } catch (error) {
            return next(error);
        }
    }
);

router.get('/:id/avatar', async (req, res, next) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            error: 'Identificador de usuario inválido.'
        });
    }

    try {
        const resultado = await pool.query(
            `SELECT avatar_datos
             FROM public.usuarios
             WHERE id = $1`,
            [id]
        );

        const imagen = resultado.rows[0]?.avatar_datos;

        if (!imagen) {
            return res.status(404).json({
                error: 'El usuario no tiene un avatar almacenado.'
            });
        }

        return res
            .set({
                'Content-Type': 'image/webp',
                'Cache-Control': 'no-store',
                'X-Content-Type-Options': 'nosniff'
            })
            .send(imagen);
    } catch (error) {
        return next(error);
    }
});

export default router;