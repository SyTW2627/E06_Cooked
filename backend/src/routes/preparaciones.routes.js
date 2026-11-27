import { Router } from 'express';
import { requerirAutenticacion } from '../middleware/auth.middleware.js'

import {
  iniciarPreparacion,
  obtenerPreparacion,
  cambiarRaciones,
  buscarPreparacionPendiente,
  completarPaso,
  obtenerImagenPasoPreparacion,
  listarPreparacionesPendientes,
  pausarPreparacion,
  reanudarPreparacion,
  finalizarPreparacion,
  abandonarPreparacion,
  eliminarPreparacion,
  listarHistorialPreparaciones,
  finalizarPreparacion: vi.fn(),
  abandonarPreparacion: vi.fn(),
  eliminarPreparacion: vi.fn(),
  listarHistorialPreparaciones: vi.fn(),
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

router.get(
  '/pendientes',
  requerirAutenticacion,
  async (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');

    try {
      const preparaciones = await listarPreparacionesPendientes(
        req.usuario.id
      );

      return res.status(200).json({ preparaciones });
    } catch (error) {
      return next(error);
    }
  }
);

// Obtiene el historial de preparaciones finalizadas o abandonadas de un usuario concreto, paginando los resultados.

router.get(
  '/historial',
  requerirAutenticacion,
  async (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');

    const textoPagina = req.query.pagina ?? '1';

    if (
      typeof textoPagina !== 'string' ||
      !/^[1-9]\d*$/.test(textoPagina) ||
      !Number.isSafeInteger(Number(textoPagina)) ||
      Number(textoPagina) > 1000000
    ) {
      return res.status(400).json({
        error: 'La página del historial no es válida.',
      });
    }

    try {
      const resultado = await listarHistorialPreparaciones(
        req.usuario.id,
        Number(textoPagina)
      );

      return res.status(200).json(resultado);
    } catch (error) {
      if (error.status === 400) {
        return res.status(400).json({ error: error.message });
      }

      return next(error);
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

// Completa un paso de una preparación pendiente, avanzando al siguiente paso si lo hay.

router.patch(
  '/:id/pasos/:numero/completar',
  requerirAutenticacion,
  async (req, res, next) => {
    if (!identificadorValido(req.params.id)) {
      return res.status(400).json({
        error: 'El identificador de la preparación no es válido.',
      });
    }

    if (
      !identificadorValido(req.params.numero) ||
      Number(req.params.numero) > 32767
    ) {
      return res.status(400).json({
        error: 'El número de paso no es válido.',
      });
    }

    const body = req.body;

    if (
      body !== undefined &&
      (
        body === null ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        Object.keys(body).length > 0
      )
    ) {
      return res.status(400).json({
        error: 'Esta operación no admite campos en el cuerpo.',
      });
    }

    try {
      const preparacion = await completarPaso(
        req.usuario.id,
        Number(req.params.id),
        Number(req.params.numero)
      );

      return res.status(200).json({
        message: 'Paso completado.',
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

// Obtiene la imagen de un paso de una preparación pendiente, si existe.

router.get(
  '/:id/pasos/:pasoId/imagen',
  requerirAutenticacion,
  async (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');

    if (
      !identificadorValido(req.params.id) ||
      !identificadorValido(req.params.pasoId)
    ) {
      return res.status(400).json({
        error: 'El identificador de la preparación o del paso no es válido.',
      });
    }

    try {
      const imagen = await obtenerImagenPasoPreparacion(
        req.usuario.id,
        Number(req.params.id),
        Number(req.params.pasoId)
      );

      res.set({
        'Content-Type': 'image/webp',
        'X-Content-Type-Options': 'nosniff',
      });

      return res.status(200).send(imagen);
    } catch (error) {
      if (error.status === 404) {
        return res.status(404).json({
          error: error.message,
        });
      }

      return next(error);
    }
  }
);

// Registra rutas para pausar y reanudar una preparación pendiente, cambiando su estado y pausando o reanudando los temporizadores según corresponda.

function registrarCambioEstado(ruta, operacion, mensaje) {
  router.patch(
    ruta,
    requerirAutenticacion,
    async (req, res, next) => {
      res.set('Cache-Control', 'private, no-store');

      if (!identificadorValido(req.params.id)) {
        return res.status(400).json({
          error: 'El identificador de la preparación no es válido.',
        });
      }

      const body = req.body;

      if (
        body !== undefined &&
        (
          body === null ||
          typeof body !== 'object' ||
          Array.isArray(body) ||
          Object.keys(body).length > 0
        )
      ) {
        return res.status(400).json({
          error: 'Esta operación no admite campos en el cuerpo.',
        });
      }

      try {
        const preparacion = await operacion(
          req.usuario.id,
          Number(req.params.id)
        );

        return res.status(200).json({
          message: mensaje,
          preparacion,
        });
      } catch (error) {
        if ([404, 409].includes(error.status)) {
          return res.status(error.status).json({
            error: error.message,
          });
        }

        return next(error);
      }
    }
  );
}

registrarCambioEstado(
  '/:id/pausar',
  pausarPreparacion,
  'Preparación pausada. El progreso se ha guardado.'
);

registrarCambioEstado(
  '/:id/reanudar',
  reanudarPreparacion,
  'Preparación reanudada.'
);

// Registra rutas para finalizar o abandonar una preparación pendiente, cambiando su estado y cerrando los temporizadores según corresponda.

registrarCambioEstado(
  '/:id/finalizar',
  finalizarPreparacion,
  'Preparación finalizada y registrada en el historial.'
);

registrarCambioEstado(
  '/:id/abandonar',
  abandonarPreparacion,
  'Preparación abandonada. Puedes comenzar otra cuando quieras.'
);

router.delete(
  '/:id',
  requerirAutenticacion,
  async (req, res, next) => {
    if (!identificadorValido(req.params.id)) {
      return res.status(400).json({
        error: 'El identificador de la preparación no es válido.',
      });
    }

    try {
      await eliminarPreparacion(
        req.usuario.id,
        Number(req.params.id)
      );

      return res.status(204).send();
    } catch (error) {
      if ([404, 409].includes(error.status)) {
        return res.status(error.status).json({
          error: error.message,
        });
      }

      return next(error);
    }
  }
);

export default router;
