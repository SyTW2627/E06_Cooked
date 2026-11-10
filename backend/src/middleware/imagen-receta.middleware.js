import multer from 'multer';
import sharp from 'sharp';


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
            .resize({
                width: 1600,
                height: 1200,
                fit: 'inside',
                withoutEnlargement: true
            })
            .webp({ quality: 85 })
            .toBuffer();

        req.imagenRecetaGuardada = { datos };
    } catch {
        return res.status(400).json({
            error: 'La imagen no es válida o supera las dimensiones permitidas.'
        });
    }

    return next();
}