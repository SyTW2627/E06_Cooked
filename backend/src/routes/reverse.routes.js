import { Router } from 'express';
import { requerirAutenticacion } from '../middleware/auth.middleware.js';
import { obtenerRecomendacionesReverse } from '../services/reverse-recomendaciones.service.js';
import { NUTRIENTES } from '../services/reverse.service.js';
import { obtenerEstadisticasReverse } from '../services/reverse-estadisticas.service.js';

const router = Router();

const FILTROS_PERMITIDOS = [
  'tiempoMax',
  'kcalMax',
  'categoria',
  'proteinasMin',
  'hidratosMax',
  'grasasMax',
];

function esObjeto(valor) {
  return valor !== null &&
    typeof valor === 'object' &&
    !Array.isArray(valor);
}

function esNumeroValido(valor) {
  return typeof valor === 'number' &&
    Number.isFinite(valor) &&
    valor >= 0;
}


router.post(
  '/recomendaciones',
  requerirAutenticacion,
  async (req, res, next) => {
    const {
      objetivos,
      filtros = {},
      limite = 6,
    } = req.body ?? {};


    if (!esObjeto(objetivos) || Object.keys(objetivos).length === 0) {
      return res.status(400).json({
        error: 'Debes indicar al menos un objetivo nutricional.',
      });
    }

    for (const [campo, valor] of Object.entries(objetivos)) {
      if (!NUTRIENTES.includes(campo) || !esNumeroValido(valor)) {
        return res.status(400).json({
          error: `Objetivo nutricional inválido: ${campo}.`,
        });
      }
    }

    if (!esObjeto(filtros)) {
      return res.status(400).json({
        error: 'Los filtros deben ser un objeto.',
      });
    }

    for (const [campo, valor] of Object.entries(filtros)) {
      if (!FILTROS_PERMITIDOS.includes(campo) || !esNumeroValido(valor)) {
        return res.status(400).json({
          error: `Filtro inválido: ${campo}.`,
        });
      }
    }


    if (
      filtros.categoria !== undefined &&
      (
        !Number.isInteger(filtros.categoria) ||
        filtros.categoria <= 0 ||
        filtros.categoria > 2147483647
      )
    ) {
      return res.status(400).json({
        error: 'El identificador de categoría no es válido.',
      });
    }

    if (
      !Number.isInteger(limite) ||
      limite < 1 ||
      limite > 50
    ) {
      return res.status(400).json({
        error: 'El límite debe ser un entero entre 1 y 50.',
      });
    }

    try {
      const recomendaciones = await obtenerRecomendacionesReverse(
        req.usuario.id,
        { objetivos, filtros, limite }
      );

      return res.status(200).json({ recomendaciones });
    } catch (error) {
      return next(error);
    }
  }
);

router.get(
  '/estadisticas',
  requerirAutenticacion,
  async (req, res, next) => {
    const periodo = req.query.periodo ?? '7';

    if (!['7', 'all'].includes(periodo)) {
      return res.status(400).json({
        error: 'El periodo debe ser 7 o all.',
      });
    }

    try {
      const estadisticas = await obtenerEstadisticasReverse(
        req.usuario.id,
        periodo
      );

      return res.status(200).json({ estadisticas });
    } catch (error) {
      return next(error);
    }
  }
);

export default router;