import {Router} from 'express';
import argon2 from 'argon2';
import {pool} from '../db.js';

const router = Router();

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

    if(longitudContrasena < 15 || longitudContrasena > 128) {
        return res.status(400).json({
        error: 'La contraseña debe tener entre 15 y 128 caracteres'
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