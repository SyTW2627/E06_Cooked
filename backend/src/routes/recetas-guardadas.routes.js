import { Router } from 'express';
import { requerirAutenticacion } from '../middleware/auth.middleware.js';
import {
  ESTADOS_RECETA,
  listarRecetasGuardadas,
  guardarReceta,
  cambiarEstadoReceta,
  quitarRecetaGuardada,
} from '../services/recetas-guardadas.service.js';

const router = Router();

router.use(requerirAutenticacion);

router.param('recetaId', (req, res, next, valor) => {
  const recetaId = Number(valor);

  if (!/^[1-9]\d*$/.test(valor) || !Number.isSafeInteger(recetaId)) {
    return res.status(400).json({
      error: 'El identificador de la receta no es válido.',
    });
  }

  req.recetaGuardadaId = recetaId;
  return next();
});

// Consultar la biblioteca, con filtro opcional por estado.
router.get('/', async (req, res, next) => {
  const estado = req.query.estado;

  if (
    estado !== undefined &&
    (typeof estado !== 'string' || !ESTADOS_RECETA.includes(estado))
  ) {
    return res.status(400).json({
      error: 'El estado debe ser pendiente, en_preparacion o finalizada.',
    });
  }

  try {
    const recetas = await listarRecetasGuardadas(
      req.usuario.id,
      estado
    );

    return res.json({ recetas });
  } catch (error) {
    return next(error);
  }
});

// Guardar una receta inicialmente como pendiente.
router.post('/:recetaId', async (req, res, next) => {
  try {
    const guardada = await guardarReceta(
      req.usuario.id,
      req.recetaGuardadaId
    );

    if (!guardada) {
      return res.status(409).json({
        error: 'Esta receta ya está en tu biblioteca.',
      });
    }

    return res.status(201).json({ guardada });
  } catch (error) {
    if (
      error.code === '23503' &&
      error.constraint === 'fk_recetas_guardadas_receta'
    ) {
      return res.status(404).json({
        error: 'La receta no existe.',
      });
    }

    return next(error);
  }
});

// Cambiar el estado de una receta de tu biblioteca.
router.patch('/:recetaId', async (req, res, next) => {
  const estado = req.body?.estado;

  if (typeof estado !== 'string' || !ESTADOS_RECETA.includes(estado)) {
    return res.status(400).json({
      error: 'El estado debe ser pendiente, en_preparacion o finalizada.',
    });
  }

  try {
    const guardada = await cambiarEstadoReceta(
      req.usuario.id,
      req.recetaGuardadaId,
      estado
    );

    if (!guardada) {
      return res.status(404).json({
        error: 'Esta receta no está en tu biblioteca.',
      });
    }

    return res.json({ guardada });
  } catch (error) {
    return next(error);
  }
});

// Quitar de tu biblioteca sin borrar la receta original.
router.delete('/:recetaId', async (req, res, next) => {
  try {
    const eliminada = await quitarRecetaGuardada(
      req.usuario.id,
      req.recetaGuardadaId
    );

    if (!eliminada) {
      return res.status(404).json({
        error: 'Esta receta no está en tu biblioteca.',
      });
    }

    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
});

export default router;