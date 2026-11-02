import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';

const secreto = process.env.JWT_SECRET;

// Esperamos la clave de 64 caracteres hexadecimales que generamos.
if (!/^[a-fA-F0-9]{64}$/.test(secreto ?? '')) {
    throw new Error(
        'JWT_SECRET debe contener 64 caracteres hexadecimales en el .env'
    );
}

const clave = Buffer.from(secreto, 'hex');

const emisor = 'cooked';
const audiencia = 'cooked-api';

export const duracionTokenSegundos = 15 * 60; // expira en 15 minutos

export function crearTokenAcceso(idUsuario, versionSesion) {
    if (!Number.isInteger(versionSesion) || versionSesion < 0) {
        throw new Error('La versión de sesión debe ser un entero no negativo.');
    }

    return jwt.sign(
        {
            tipo: 'acceso',
            version_sesion: versionSesion
        },
        clave,
        {
            algorithm: 'HS256',
            subject: String(idUsuario),
            jwtid: randomUUID(),
            issuer: emisor,
            audience: audiencia,
            expiresIn: duracionTokenSegundos
        }
    );
}

export function verificarTokenAcceso(token) {
    const datos = jwt.verify(token, clave, {
        algorithms: ['HS256'],
        issuer: emisor,
        audience: audiencia,
        maxAge: duracionTokenSegundos
    });

    // Comprobamos que contiene los datos que necesita nuestra API.
    if (
        typeof datos !== 'object' ||
        datos === null ||
        datos.tipo !== 'acceso' ||
        typeof datos.sub !== 'string' ||
        !/^[1-9]\d{0,18}$/.test(datos.sub) ||
        typeof datos.jti !== 'string' ||
        datos.jti.length === 0 ||
        !Number.isInteger(datos.version_sesion) ||
        datos.version_sesion < 0 ||
        !Number.isInteger(datos.exp)
    ) {
        throw new jwt.JsonWebTokenError('Token de acceso inválido');
    }

    return datos;
}