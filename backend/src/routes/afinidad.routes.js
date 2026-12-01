import { Router } from 'express';
import { requerirAutenticacion } from '../middleware/auth.middleware.js';
import { obtenerAfinidad } from '../services/afinidad.service.js';

const router = Router();

// Afinidad de una receta para el usuario de la sesión (SCRUM-116). Sin sesión: 401.
router.get('/:id/afinidad', requerirAutenticacion, async (req, res, next) => {
  const id = req.params.id;

  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    return res.status(400).json({ error: 'Identificador de receta inválido.' });
  }

  try {
    const afinidad = await obtenerAfinidad(req.usuario.id, Number(id));

    if (afinidad === null) {
      return res.status(404).json({ error: 'Receta no encontrada.' });
    }

    return res.status(200).json({ afinidad });
  } catch (error) {
    return next(error);
  }
});

export default router;
