import { Router } from 'express';
import { obtenerReceta, listarRecetas } from '../services/recetas.service.js';

const router = Router();
router.get('/', async (req, res) => {
  const { q, categoria, tiempo_max, pagina, limite } = req.query;

  const enteroPositivo = (valor, porDefecto) => {
    if (valor === undefined) return porDefecto;
    const n = Number(valor);
    return Number.isInteger(n) && n > 0 ? n : null;
  };

  const idsCategoria = categoria === undefined ? null : [].concat(categoria).map(Number);
  if (idsCategoria && !idsCategoria.every((n) => Number.isInteger(n) && n > 0)) {
    return res.status(400).json({ error: 'categoria inválida' });
  }

  const tiempoMax = enteroPositivo(tiempo_max, undefined);
  const paginaNum = enteroPositivo(pagina, 1);
  const limiteNum = enteroPositivo(limite, 12);
  if (tiempoMax === null || paginaNum === null || limiteNum === null) {
    return res.status(400).json({ error: 'parámetros numéricos inválidos' });
  }

  const resultado = await listarRecetas({
    q: typeof q === 'string' && q.trim() ? q.trim() : null,
    categorias: idsCategoria,
    tiempoMax: tiempoMax ?? null,
    pagina: paginaNum,
    limite: Math.min(limiteNum, 50),
  });
  res.json(resultado);
});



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