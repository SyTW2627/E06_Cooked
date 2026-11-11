import {Router} from 'express';
import argon2 from 'argon2';
import {pool} from '../db.js';
import { OAuth2Client } from 'google-auth-library';
import { randomBytes } from 'node:crypto';

const router = Router();

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

import {
    crearTokenAcceso,
    duracionTokenSegundos
} from '../services/tokens.service.js';

// ############################# REGISTER ###########################################

router.post('/register', async (req, res, next) => {
    const datos = req.body ?? {};
    const {
        correo,
        nombre_usuario,
        nombre_visible,
        contrasena
    } = datos;

    // Comprobamos los tipos antes de utilizar los datos.
    const campos = [correo, nombre_usuario, nombre_visible, contrasena];
    if(!campos.every(campo => typeof campo === 'string')) {
        return res.status(400).json({
            error: 'Correo, nombre de usuario, nombre visible y contraseña son obligatorios.'
        });
    }

    const correoNormalizado = correo.trim().toLowerCase();
    const nombreUsuarioNormalizado = nombre_usuario.trim().toLowerCase();
    const nombreVisibleNormalizado = nombre_visible.trim();

    if(
    correoNormalizado.length > 255 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoNormalizado)
    ) {
        return res.status(400).json({
            error: 'Introduce un correo válido.'
        });
    }

    if (!/^[a-zA-Z0-9_.-]{3,50}$/.test(nombreUsuarioNormalizado)) {
        return res.status(400).json({
        error: 'El nombre de usuario debe tener entre 3 y 50 caracteres: letras sin tildes, números, puntos, guiones o guiones bajos'
        });
    }

    if (nombreVisibleNormalizado.length === 0 || nombreVisibleNormalizado.length > 100) {
        return res.status(400).json({
        error: 'El nombre visible debe tener entre 1 y 100 caracteres'
        });
    }

    const longitudContrasena = [...contrasena].length;

    if(longitudContrasena < 5 || longitudContrasena > 18) {
        return res.status(400).json({
        error: 'La contraseña debe tener entre 5 y 18 caracteres'
        });
    }

    try {

        // Guardamos el hash, conservando la contraseña tal como se escribió.
        const contrasenaHash = await argon2.hash(contrasena, {
            type: argon2.argon2id
        });

        const resultado = await pool.query(
            `INSERT INTO public.usuarios
                (correo, nombre_usuario, nombre_visible, contrasena_hash)
            VALUES ($1, $2, $3, $4)
            RETURNING id, correo, nombre_usuario, nombre_visible, creado_en`,
            [correoNormalizado, nombreUsuarioNormalizado, nombreVisibleNormalizado, contrasenaHash]
        );

        return res.status(201).json({
            message: 'Usuario registrado correctamente',
            usuario: resultado.rows[0]
        });

    } catch (error) {

        const restriccionesUsuario = [
            'uq_usuarios_correo',
            'uq_usuarios_nombre_usuario'
        ];

        if (error.code === '23505' && restriccionesUsuario.includes(error.constraint)) {
            return res.status(409).json({
            error: 'El correo o el nombre de usuario ya están registrados'
            });
        }

        return next(error);
    }


});


export default router;



// ############################# LOGIN ###########################################



// Se genera una sola vez al cargar el módulo.
// Permite realizar una comprobación aunque el usuario no exista.
const hashDeApoyoLogin = await argon2.hash(
    'Cooked-comprobacion-de-acceso',
    { type: argon2.argon2id }
);

router.post('/login', async (req, res, next) => {
    res.set('Cache-Control', 'no-store');

    const { correo, contrasena } = req.body ?? {};

    if (
        typeof correo !== 'string' ||
        typeof contrasena !== 'string'
    ) {
        return res.status(400).json({
            error: 'Correo y contraseña son obligatorios.'
        });
    }

    const correoNormalizado = correo.trim().toLowerCase();

    if (
        correoNormalizado.length > 255 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoNormalizado)
    ) {
        return res.status(400).json({
            error: 'Introduce un correo válido.'
        });
    }

    const longitudContrasena = [...contrasena].length;

    if (longitudContrasena === 0 || longitudContrasena > 128) {
        return res.status(400).json({
            error: 'La contraseña debe tener entre 1 y 128 caracteres.'
        });
    }

    try {
        const resultado = await pool.query(
            `SELECT id, correo, nombre_usuario,
                    nombre_visible, contrasena_hash, version_sesion
             FROM public.usuarios
             WHERE lower(correo) = $1
             LIMIT 1`,
            [correoNormalizado]
        );

        const usuario = resultado.rows[0];
        const hashGuardado = usuario?.contrasena_hash;

        const hashCompatible =
            typeof hashGuardado === 'string' &&
            hashGuardado.startsWith('$argon2id$');

        let hashParaVerificar = hashDeApoyoLogin;

        if (hashCompatible) {
            hashParaVerificar = hashGuardado;
        }

        const contrasenaCorrecta = await argon2.verify(
            hashParaVerificar,
            contrasena
        );

        if (!usuario || !hashCompatible || !contrasenaCorrecta) {
            return res.status(401).json({
                error: 'Correo o contraseña incorrectos.'
            });
        }

        const token = crearTokenAcceso(
            usuario.id,
            usuario.version_sesion
        );

        return res.status(200).json({
            message: 'Sesión iniciada correctamente',
            token,
            token_type: 'Bearer',
            expires_in: duracionTokenSegundos,
            usuario: {
                id: usuario.id,
                correo: usuario.correo,
                nombre_usuario: usuario.nombre_usuario,
                nombre_visible: usuario.nombre_visible
            }
        });


    } catch (error) {
        return next(error);
    }
});

// ############################# LOGIN CON GOOGLE ###########################################

router.post('/google', async (req, res, next) => {
    res.set('Cache-Control', 'no-store');

    const {credential} = req.body ?? {};

    if (typeof credential !== 'string' || credential.length === 0) {
        return res.status(400).json({
            error: 'No se ha recivido el token de Google.'
        });
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
        return res.status(500).json({
            error: 'No se ha configurado el ID de cliente de Google.'
        });
    }

    try {
        // Verificamos el token proporcionado por Google.
        let payload;

        try {
            const ticket = await googleClient.verifyIdToken({
                idToken: credential,
                audience: process.env.GOOGLE_CLIENT_ID
            });

            payload = ticket.getPayload();

        } catch {
            return res.status(401).json({
                error: 'El token de Google no es válido.'
            });
        }
        
        // Comprobamos datos de la cuenta de Google
        if (
                !payload ||
                !payload.sub ||
                !payload.email ||
                payload.email_verified !== true
            ) {
                return res.status(401).json({
                    error: 'No se ha podido verificar tu cuenta de Google.'
                });
            }

        const googleId = payload.sub;
        const correo = payload.email.trim().toLocaleLowerCase();

        const nombreVisible = (payload.name || correo.split('@')[0]).trim().slice(0, 100);

        const avatarUrl = payload.picture || null;

        // Buscamos al usuario por su identificador de Google.
        const resultadoGoogle = await pool.query(
            `SELECT id, correo, nombre_usuario,
                    nombre_visible, version_sesion
             FROM public.usuarios
             WHERE google_id = $1
             LIMIT 1`,
            [googleId]
        );

        let usuario = resultadoGoogle.rows[0];

        /* Si no existe una cuenta vinculada a Google,
        comprobamos si el correo ya pertenece a otro usuario.*/
        if (!usuario) {
            const resultadoCorreo = await pool.query(
                `SELECT id
                 FROM public.usuarios
                 WHERE lower(correo) = $1
                 LIMIT 1`,
                [correo]
            );

            if (resultadoCorreo.rows.length > 0) {
                return res.status(409).json({
                    error: 'Este correo ya tiene una cuenta en Cooked. Inicia sesión con tu método habitual.'
                });
            }

            // Generamos un nombre de usuario único.
            const parteLocal = correo
                .split('@')[0]
                .toLowerCase()
                .replace(/[^a-z0-9_.-]/g, '-');

            const baseUsuario = parteLocal.length >= 3
                ? parteLocal
                : `usr-${parteLocal}`;

            const sufijo = randomBytes(4).toString('hex');

            const nombreUsuario =
                `${baseUsuario.slice(0, 41)}-${sufijo}`;

            // Creamos el usuario en PostgreSQL.
            const resultadoNuevo = await pool.query(
                `INSERT INTO public.usuarios
                    (correo, contrasena_hash, nombre_usuario,
                     nombre_visible, avatar_url, google_id, version_sesion)
                 VALUES ($1, NULL, $2, $3, $4, $5, 0)
                 RETURNING id, correo, nombre_usuario,
                           nombre_visible, version_sesion`,
                [
                    correo,
                    nombreUsuario,
                    nombreVisible,
                    avatarUrl,
                    googleId
                ]
            );

            usuario = resultadoNuevo.rows[0];
        }

        // Generamos el JWT de Cooked.
        const token = crearTokenAcceso(
            usuario.id,
            usuario.version_sesion
        );

        // Devolvemos la misma estructura que el login tradicional.
        return res.status(200).json({
            message: 'Sesión iniciada correctamente',
            token,
            token_type: 'Bearer',
            expires_in: duracionTokenSegundos,
            usuario: {
                id: usuario.id,
                correo: usuario.correo,
                nombre_usuario: usuario.nombre_usuario,
                nombre_visible: usuario.nombre_visible
            }
        });

    } catch (error) {
        return next(error);
    }
});