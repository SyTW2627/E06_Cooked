import { Router } from 'express';
import { obtenerReceta } from '../services/recetas.service.js';

const router = Router();

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'id inválido' });
  }
  const receta = await obtenerReceta(id);
  if (!receta) {
    return res.status(404).json({ error: 'Receta no encontrada' });
  }
  res.json(receta);
});

export default router;