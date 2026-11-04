import { Router } from "express";
import { listarResenas } from "../services/resenas.service.js";
import { requerirAutenticacion } from "../middleware/auth.middleware.js";

const router = Router();

function esEnteroPositivo(n) {
  return Number.isInteger(n) && n > 0;
}

router.get('/:id/resenas', async (req, res) => {
  const id = Number(req.params.id);
  const pagina = Number(req.query.pagina ?? 1);
  const limite = Number(req.query.limite ?? 10);

  if (!esEnteroPositivo(id) || !esEnteroPositivo(pagina) || !esEnteroPositivo(limite)) {
    return res.status(400).json({ error: 'parámetros inválidos' });
  }

  const resultado = await listarResenas(id, pagina, Math.min(limite, 50));
  res.json(resultado);
});

export default router;