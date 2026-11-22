import { Router } from 'express';
import { requerirAutenticacion } from '../middleware/auth.middleware.js'

import {
  iniciarPreparacion,
  obtenerPreparacion,
  cambiarRaciones,
  buscarPreparacionPendiente,
} from '../services/preparaciones.service.js';

const router = Router();

router.post('/', requerirAutenticacion, async (req, res, next) => {
  const body = req.body;

  if (
    body === null ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    return res.status(400).json({
      error: 'El cuerpo debe ser un objeto JSON.',
    });
  }

  const camposPermitidos = ['receta_id', 'raciones'];

  if (Object.keys(body).some((campo) => !camposPermitidos.includes(campo))) {
    return res.status(400).json({
      error: 'Solo se admiten los campos receta_id y raciones.',
    });
  }

  const { receta_id, raciones } = body;

  if (!Number.isSafeInteger(receta_id) || receta_id <= 0) {
    return res.status(400).json({
      error: 'El identificador de la receta debe ser un entero positivo.',
    });
  }

  if (!Number.isInteger(raciones) || raciones < 1 || raciones > 100) {
    return res.status(400).json({
      error: 'Las raciones deben ser un entero entre 1 y 100.',
    });
  }

  try {
    const preparacion = await iniciarPreparacion(
      req.usuario.id,
      receta_id,
      raciones
    );

    return res.status(201).json({
      message: 'Preparación iniciada correctamente.',
      preparacion,
    });
  } catch (error) {
    if ([404, 409].includes(error.status)) {
      return res.status(error.status).json({
        error: error.message,
      });
    }

    next(error);
  }
});

// Valida que el identificador sea un número entero positivo.
function identificadorValido(texto) {
  return /^\d+$/.test(texto)
    && Number.isSafeInteger(Number(texto))
    && Number(texto) > 0;
}

// Busca todas las preparaciones pendientes de un usuario concreto.
router.get(
  '/pendiente/:recetaId',
  requerirAutenticacion,
  async (req, res, next) => {
    if (!identificadorValido(req.params.recetaId)) {
      return res.status(400).json({
        error: 'El identificador de la receta no es válido.',
      });
    }

    try {
      const preparacion = await buscarPreparacionPendiente(
        req.usuario.id,
        Number(req.params.recetaId)
      );

      return res.status(200).json({ preparacion });
    } catch (error) {
      next(error);
    }
  }
);


// Obtiene la preparación y sus ingredientes y pasos, sin bloquear nada.
router.get('/:id', requerirAutenticacion, async (req, res, next) => {
  if (!identificadorValido(req.params.id)) {
    return res.status(400).json({
      error: 'El identificador de la preparación no es válido.',
    });
  }

  try {
    const preparacion = await obtenerPreparacion(
      req.usuario.id,
      Number(req.params.id)
    );

    return res.status(200).json({ preparacion });
  } catch (error) {
    if (error.status === 404) {
      return res.status(404).json({ error: error.message });
    }

    next(error);
  }
});

// Cambia las raciones de una preparación pendiente, recalculando las cantidades de los ingredientes.
router.patch(
  '/:id/raciones',
  requerirAutenticacion,
  async (req, res, next) => {
    if (!identificadorValido(req.params.id)) {
      return res.status(400).json({
        error: 'El identificador de la preparación no es válido.',
      });
    }

    const body = req.body;

    if (
      body === null ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).some((campo) => campo !== 'raciones')
    ) {
      return res.status(400).json({
        error: 'Envía un objeto JSON con el campo raciones.',
      });
    }

    if (
      !Number.isInteger(body.raciones) ||
      body.raciones < 1 ||
      body.raciones > 100
    ) {
      return res.status(400).json({
        error: 'Las raciones deben ser un entero entre 1 y 100.',
      });
    }

    try {
      const preparacion = await cambiarRaciones(
        req.usuario.id,
        Number(req.params.id),
        body.raciones
      );

      return res.status(200).json({
        message: 'Raciones actualizadas correctamente.',
        preparacion,
      });
    } catch (error) {
      if ([404, 409].includes(error.status)) {
        return res.status(error.status).json({
          error: error.message,
        });
      }

      next(error);
    }
  }
);

export default router;