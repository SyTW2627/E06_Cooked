import { Router } from 'express';
import { pool } from '../db.js';
import { requerirAutenticacion } from '../middleware/auth.middleware.js';

const router = Router();

// GET /api/ingredientes?q=(nombre_ingrediente)
// GET /api/ingredientes?ids=10,31
// Los dos devuelven [{ id, nombre }]
router.get('/', requerirAutenticacion, async (req, res, next) => {

  // Modo 1: buscar por ids (para mostrar los ingredientes ya guardados)
  if (typeof req.query.ids === 'string') {
    const ids = req.query.ids.split(',').map(Number);

    if (
      ids.length > 100 ||
      !ids.every(id => Number.isSafeInteger(id) && id > 0)
    ) {
      return res.status(400).json({ error: 'ids inválidos.' });
    }

    try {
      const { rows } = await pool.query(
        `SELECT id, nombre
         FROM public.ingredientes
         WHERE id = ANY($1::bigint[])
         ORDER BY nombre`,
        [ids]
      );

      return res.json(
        rows.map(fila => ({ id: Number(fila.id), nombre: fila.nombre }))
      );
    } catch (error) {
      return next(error);
    }
  }

  // Modo 2: buscar por texto (para el buscador del formulario)  
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    if (q.length < 2 || q.length > 25) {
        return res.status(400).json({
            error: 'La búsqueda debe tener entre 2 y 25 caracteres.'
        });
    }

    const patron = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    
    try {
    const { rows } = await pool.query(
      `SELECT id, nombre
       FROM public.ingredientes
       WHERE nombre ILIKE $1
       ORDER BY nombre
       LIMIT 20`,
      [patron]
    );

    return res.json(
      rows.map(fila => ({ id: Number(fila.id), nombre: fila.nombre }))
    );
  } catch (error) {
    return next(error);
  }
});

export default router;
