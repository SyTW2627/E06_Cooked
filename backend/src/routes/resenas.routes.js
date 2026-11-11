import { Router } from "express";
import { listarResenas, guardarResena, eliminarResena } from "../services/resenas.service.js";
import { requerirAutenticacion } from "../middleware/auth.middleware.js";

const router = Router();

function esEnteroPositivo(n) {
  return Number.isInteger(n) && n > 0;
}

router.get('/:id/resenas', async (req, res) => {
  const id = Number(req.params.id);
  const pagina = Number(req.query.pagina ?? 1);
  const limite = Number(req.query.limite ?? 10);
  const orden = req.query.orden ?? 'recientes';

  if (!esEnteroPositivo(id) || !esEnteroPositivo(pagina) || !esEnteroPositivo(limite)) {
    return res.status(400).json({ error: 'parámetros inválidos' });
  }
  if (orden !== 'recientes' && orden !== 'valoradas') {
    return res.status(400).json({ error: 'orden inválido (recientes o valoradas)'});
  }

  const resultado = await listarResenas(id, pagina, Math.min(limite, 50), orden);
  res.json(resultado);
});

router.post('/:id/resenas', requerirAutenticacion, async (req, res) => {
  const id = Number(req.params.id);
  const {puntuacion, comentario} = req.body ?? {};

  if (!esEnteroPositivo(id)) {
    return res.status(400).json({error: 'id invalido'});
  }
  if (!Number.isInteger(puntuacion) || puntuacion < 1 || puntuacion > 5) {
    return res.status(400).json({ error: 'La puntuación debe ser un entero entre 1 y 5' });
  }
  if (comentario !== undefined && comentario !== null && (typeof comentario !== 'string' || comentario.length > 1000)) {
    return res.status(400).json({ error: 'El comentario debe ser un texto de hasta 1000 caracteres' });
  }

  const resultado = await guardarResena(id, req.usuario.id, puntuacion, comentario?.trim() || null);

  if (resultado === 'no_existe') {
    return res.status(404).json({error: 'Receta no encontrada'});
  }
  if (resultado === 'propietario') {
    return res.status(403).json({error: 'No puedes valorar tu propia receta'});
  }
  res.json(resultado);
});

router.delete('/:id/resenas', requerirAutenticacion, async (req, res) => {
  const id = Number(req.params.id);
  if (!esEnteroPositivo(id)) {
    return res.status(400).json({error: 'id inválido'});
  }

  const borrar = await eliminarResena(id, req.usuario.id);
  if (!borrar) {
    return res.status(404).json({error: 'No tienes ninguna reseña en esta receta'});
  }
  res.status(204).send();
});

export default router;