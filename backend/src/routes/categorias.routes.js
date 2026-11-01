import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

// GET categorias
router.get('/', async (req, res) => {
  const { rows } = await pool.query('SELECT id, nombre FROM categorias ORDER BY nombre');
  res.json(rows);
});

export default router;