import multer from 'multer';
import sharp from 'sharp';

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

        const datos = await sharp(req.file.buffer, opciones)
            .rotate()
            .resize(512, 512, {
                fit: 'cover',
                position: 'centre'
            })
            .webp({ quality: 85 })
            .toBuffer();

        req.avatarGuardado = { datos };
    } catch {
        return res.status(400).json({
            error: 'La imagen no es válida o supera las dimensiones permitidas.'
        });
    }

    return next();
}