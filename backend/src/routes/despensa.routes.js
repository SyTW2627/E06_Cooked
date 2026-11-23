import { Router } from 'express';
import { requerirAutenticacion } from '../middleware/auth.middleware.js';
import { recetasQueAprovechanDespensa } from '../services/disponibilidad.service.js';

const router = Router();

const RACIONES_MAX = 50;

// ?raciones=N (opcional) si no se indica se usan las raciones de cada receta
router.get('/recetas', requerirAutenticacion, async (req, res, next) => {
  const texto = req.query.raciones;
  let raciones;

  if (texto !== undefined) {
    if (typeof texto !== 'string' || !/^[1-9]\d*$/.test(texto) || Number(texto) > RACIONES_MAX) {
      return res.status(400).json({ error: 'raciones debe ser un entero entre 1 y 100.' });
    }
    raciones = Number(texto);
  }

  try {
    const items = await recetasQueAprovechanDespensa(Number(req.usuario.id), { raciones });
    return res.status(200).json({ items });
  } catch (error) {
    return next(error);
  }
});

export default router;
