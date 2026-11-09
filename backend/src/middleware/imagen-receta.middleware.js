import multer from 'multer';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const directorioImagenesRecetas = fileURLToPath(
    new URL('../../uploads/recetas/', import.meta.url)
);

const recibirArchivo = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
        fields: 0,
        parts: 1
    }
}).single('imagen');

export function recibirImagenReceta(req, res, next) {
    recibirArchivo(req, res, error => {
        if (error instanceof multer.MulterError) {
            if (error.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({
                    error: 'La imagen no puede superar los 5 MB.'
                });
            }

            return res.status(400).json({
                error: 'Envía una sola imagen en el campo imagen.'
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

export async function guardarImagenReceta(req, res, next) {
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
            .resize({
                width: 1600,
                height: 1200,
                fit: 'inside',
                withoutEnlargement: true
            })
            .webp({ quality: 85 })
            .toBuffer();
    } catch {
        return res.status(400).json({
            error: 'La imagen no es válida o supera las dimensiones permitidas.'
        });
    }

    const nombre = `${randomUUID()}.webp`;
    const ruta = path.join(directorioImagenesRecetas, nombre);

    try {
        await mkdir(directorioImagenesRecetas, { recursive: true });
        await writeFile(ruta, imagen, { flag: 'wx' });

        req.imagenRecetaGuardada = {
            ruta,
            url: `/api/imagenes/recetas/${nombre}`
        };

        return next();
    } catch (error) {
        return next(error);
    }
}