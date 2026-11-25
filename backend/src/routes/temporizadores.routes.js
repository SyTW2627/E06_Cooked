import { Router } from 'express';

import { requerirAutenticacion } from '../middleware/auth.middleware.js';

import {
  obtenerTemporizador,
  iniciarTemporizador,
  pausarTemporizador,
  ampliarTemporizador,
} from '../services/temporizadores.service.js';

const router = Router();

function identificadorValido(valor) {
  return /^[1-9]\d*$/.test(valor)
    && Number.isSafeInteger(Number(valor));
}

function validarIdentificadores(req, res, next) {
  if (
    !identificadorValido(req.params.id) ||
    !identificadorValido(req.params.pasoId)
  ) {
    return res.status(400).json({
      error: 'El identificador de la preparación o del paso no es válido.',
    });
  }

  return next();
}

function validarCuerpoVacio(req, res, next) {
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

  return next();
}

function validarAmpliacion(req, res, next) {
  const body = req.body;

  if (
    body === null ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some(campo => campo !== 'minutos') ||
    !Number.isInteger(body.minutos) ||
    body.minutos < 1 ||
    body.minutos > 1440
  ) {
    return res.status(400).json({
      error: 'Envía únicamente minutos, como entero entre 1 y 1440.',
    });
  }

  return next();
}

// Comparte la ejecución y el tratamiento de errores entre las rutas.
function ejecutarOperacion(operacion) {
  return async (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');

    try {
      const resultado = await operacion(
        req.usuario.id,
        Number(req.params.id),
        Number(req.params.pasoId),
        req.body?.minutos
      );

      return res.status(200).json(resultado);
    } catch (error) {
      if ([400, 404, 409].includes(error.status)) {
        return res.status(error.status).json({
          error: error.message,
        });
      }

      return next(error);
    }
  };
}

const ruta = '/:id/pasos/:pasoId/temporizador';

router.get(
  ruta,
  requerirAutenticacion,
  validarIdentificadores,
  ejecutarOperacion(obtenerTemporizador)
);

router.patch(
  `${ruta}/iniciar`,
  requerirAutenticacion,
  validarIdentificadores,
  validarCuerpoVacio,
  ejecutarOperacion(iniciarTemporizador)
);

router.patch(
  `${ruta}/pausar`,
  requerirAutenticacion,
  validarIdentificadores,
  validarCuerpoVacio,
  ejecutarOperacion(pausarTemporizador)
);

router.patch(
  `${ruta}/ampliar`,
  requerirAutenticacion,
  validarIdentificadores,
  validarAmpliacion,
  ejecutarOperacion(ampliarTemporizador)
);

export default router;