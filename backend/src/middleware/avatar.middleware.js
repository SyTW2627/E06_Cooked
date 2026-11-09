import multer from 'multer';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const directorioAvatares = fileURLToPath(
    new URL('../../uploads/avatars/', import.meta.url)
);

const recibirArchivo = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 2 * 1024 * 1024,
        files: 1,
        fields: 0,
        parts: 1
    }
}).single('avatar');

export function recibirAvatar(req, res, next) {
    recibirArchivo(req, res, error => {
        if (error instanceof multer.MulterError) {
            if (error.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({
                    error: 'La imagen no puede superar los 2 MB.'
                });
            }

            return res.status(400).json({
                error: 'Envía únicamente una imagen en el campo avatar.'
            });
        }

        if (error) {
            return next(error);
        }

        if (!req.file) {
            return res.status(400).json({
                error: 'Debes seleccionar una imagen.'
            });
        }

        return next();
    });
}

export async function guardarAvatar(req, res, next) {
    let imagen;

    try {
        const opciones = {
            limitInputPixels: 16_000_000,
            failOn: 'warning'
        };

        const metadatos = await sharp(
            req.file.buffer,
            opciones
        ).metadata();

        if (
            !['jpeg', 'png', 'webp'].includes(metadatos.format) ||
            (metadatos.pages ?? 1) > 1
        ) {
            return res.status(400).json({
                error: 'Selecciona una imagen JPG, PNG o WebP sin animación.'
            });
        }

        imagen = await sharp(req.file.buffer, opciones)
            .rotate()
            .resize(512, 512, {
                fit: 'cover',
                position: 'centre'
            })
            .webp({ quality: 85 })
            .toBuffer();
    } catch {
        return res.status(400).json({
            error: 'La imagen no es válida o supera las dimensiones permitidas.'
        });
    }

    const nombre = `${randomUUID()}.webp`;
    const ruta = path.join(directorioAvatares, nombre);

    try {
        await mkdir(directorioAvatares, { recursive: true });
        await writeFile(ruta, imagen, { flag: 'wx' });

        req.avatarGuardado = {
            ruta,
            url: `/api/imagenes/avatars/${nombre}`
        };

        return next();
    } catch (error) {
        return next(error);
    }
}