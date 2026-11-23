import { Router } from 'express';
import { pool } from '../db.js';
import { requerirAutenticacion } from '../middleware/auth.middleware.js';
import {
  recibirImagenReceta,
  guardarImagenReceta,
} from '../middleware/imagen-receta.middleware.js';

const router = Router();

function identificadorValido(valor) {
  return /^[1-9]\d*$/.test(valor)
    && Number.isSafeInteger(Number(valor));
}

function validarIdentificadores(req, res, next) {
  if (
    !identificadorValido(req.params.recetaId) ||
    !identificadorValido(req.params.pasoId)
  ) {
    return res.status(400).json({
      error: 'Los identificadores de receta y paso no son válidos.',
    });
  }

  next();
}

async function comprobarAutor(req, res, next) {
  try {
    const resultado = await pool.query(
      `SELECT r.autor_id
       FROM public.pasos_receta p
       JOIN public.recetas r ON r.id = p.receta_id
       WHERE p.id = $1 AND p.receta_id = $2`,
      [Number(req.params.pasoId), Number(req.params.recetaId)]
    );

    const paso = resultado.rows[0];

    if (!paso) {
      return res.status(404).json({
        error: 'Paso no encontrado en esta receta.',
      });
    }

    if (Number(paso.autor_id) !== Number(req.usuario.id)) {
      return res.status(403).json({
        error: 'Solo el autor puede modificar la imagen del paso.',
      });
    }

    next();
  } catch (error) {
    next(error);
  }
}

const rutaImagen = '/:recetaId/pasos/:pasoId/imagen';

// La foto publicada puede consultarse igual que la receta.
router.get(
  rutaImagen,
  validarIdentificadores,
  async (req, res, next) => {
    try {
      const resultado = await pool.query(
        `SELECT imagen_datos
         FROM public.pasos_receta
         WHERE id = $1 AND receta_id = $2`,
        [Number(req.params.pasoId), Number(req.params.recetaId)]
      );

      const imagen = resultado.rows[0]?.imagen_datos;

      if (!imagen) {
        return res.status(404).json({
          error: 'Este paso no tiene una imagen almacenada.',
        });
      }

      return res.set({
        'Content-Type': 'image/webp',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      }).send(imagen);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  rutaImagen,
  requerirAutenticacion,
  validarIdentificadores,
  comprobarAutor,
  recibirImagenReceta,
  guardarImagenReceta,
  async (req, res, next) => {
    try {
      const recetaId = Number(req.params.recetaId);
      const pasoId = Number(req.params.pasoId);

      const resultado = await pool.query(
        `UPDATE public.pasos_receta p
         SET imagen_datos = $1
         FROM public.recetas r
         WHERE p.id = $2
           AND p.receta_id = $3
           AND r.id = p.receta_id
           AND r.autor_id = $4
         RETURNING p.id`,
        [
          req.imagenRecetaGuardada.datos,
          pasoId,
          recetaId,
          req.usuario.id,
        ]
      );

      if (resultado.rows.length === 0) {
        return res.status(404).json({
          error: 'El paso ya no está disponible para modificarlo.',
        });
      }

      return res.status(200).json({
        message: 'Imagen del paso actualizada correctamente.',
        paso: {
          id: resultado.rows[0].id,
          imagen_url: `/api/recetas/${recetaId}/pasos/${pasoId}/imagen`,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  rutaImagen,
  requerirAutenticacion,
  validarIdentificadores,
  comprobarAutor,
  async (req, res, next) => {
    try {
      const resultado = await pool.query(
        `UPDATE public.pasos_receta p
         SET imagen_datos = NULL
         FROM public.recetas r
         WHERE p.id = $1
           AND p.receta_id = $2
           AND r.id = p.receta_id
           AND r.autor_id = $3
         RETURNING p.id`,
        [
          Number(req.params.pasoId),
          Number(req.params.recetaId),
          req.usuario.id,
        ]
      );

      if (resultado.rows.length === 0) {
        return res.status(404).json({
          error: 'El paso ya no está disponible para modificarlo.',
        });
      }

      return res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

export default router;