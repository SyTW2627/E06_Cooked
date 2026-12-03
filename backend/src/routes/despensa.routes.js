import { Router } from 'express';
import { requerirAutenticacion } from '../middleware/auth.middleware.js';
import { calcularDisponibilidad, recetasQueAprovechanDespensa } from '../services/disponibilidad.service.js';
import {
  actualizarIngrediente,
  anadirALaCompra,
  anadirIngrediente,
  listarDespensa,
  quitarIngrediente,
} from '../services/despensa.service.js';
import { UNIDADES, esUnidadValida, normalizarUnidad } from '../services/unidades.service.js';
import { validarFechaInicio } from '../services/planificador.services.js';

const router = Router();

const RACIONES_MAX = 100;

function leerRaciones(texto) {
  if (texto === undefined) return { raciones: undefined };
  if (typeof texto !== 'string' || !/^[1-9]\d*$/.test(texto) || Number(texto) > RACIONES_MAX) {
    return { error: 'raciones debe ser un entero entre 1 y 100.' };
  }
  return { raciones: Number(texto) };
}

router.get('/recetas', requerirAutenticacion, async (req, res, next) => {
  const { raciones, error } = leerRaciones(req.query.raciones);
  if (error) return res.status(400).json({ error });

  try {
    const items = await recetasQueAprovechanDespensa(Number(req.usuario.id), { raciones });
    return res.status(200).json({ items });
  } catch (error) {
    return next(error);
  }
});

router.get('/recetas/:id', requerirAutenticacion, async (req, res, next) => {
  const recetaId = leerIdUrl(req.params.id);
  if (recetaId === null) return res.status(400).json({ error: 'Id de receta inválido.' });

  const { raciones, error } = leerRaciones(req.query.raciones);
  if (error) return res.status(400).json({ error });

  try {
    const [disponibilidad] = await calcularDisponibilidad(Number(req.usuario.id), {
      recetaIds: [recetaId],
      raciones,
    });
    if (!disponibilidad) return res.status(404).json({ error: 'Receta no encontrada.' });
    return res.status(200).json({ disponibilidad });
  } catch (error) {
    return next(error);
  }
});


router.post('/recetas/:id/compra', requerirAutenticacion, async (req, res, next) => {
  const recetaId = leerIdUrl(req.params.id);
  if (recetaId === null) return res.status(400).json({ error: 'Id de receta inválido.' });

  const fechaInicio = req.body?.fechaInicio;
  if (!validarFechaInicio(fechaInicio)) {
    return res.status(400).json({ error: 'fechaInicio debe tener formato AAAA-MM-DD y ser un lunes.' });
  }

  const raciones = req.body?.raciones;
  if (raciones !== undefined && (!Number.isInteger(raciones) || raciones < 1 || raciones > RACIONES_MAX)) {
    return res.status(400).json({ error: 'raciones debe ser un entero entre 1 y 100.' });
  }

  try {
    const usuarioId = Number(req.usuario.id);
    const [disponibilidad] = await calcularDisponibilidad(usuarioId, { recetaIds: [recetaId], raciones });
    if (!disponibilidad) return res.status(404).json({ error: 'Receta no encontrada.' });

    const anadidos = await anadirALaCompra(usuarioId, fechaInicio, disponibilidad.faltan);
    return res.status(200).json({ anadidos, fecha_inicio: fechaInicio });
  } catch (error) {
    return next(error);
  }
});


const CANTIDAD_MIN = 0.01;
const CANTIDAD_MAX = 99999999.99;

function leerCantidadUnidad(cuerpo) {
  const cantidad = cuerpo?.cantidad ?? null;
  const unidad = cuerpo?.unidad ?? null;

  if (cantidad === null && unidad === null) return { cantidad: null, unidad: null };
  if (cantidad === null || unidad === null) {
    return { error: 'Indica cantidad y unidad, o ninguna de las dos.' };
  }
  if (!Number.isFinite(cantidad) || cantidad < CANTIDAD_MIN || cantidad > CANTIDAD_MAX) {
    return { error: `La cantidad debe ser un número entre ${CANTIDAD_MIN} y ${CANTIDAD_MAX}.` };
  }
  if (!esUnidadValida(unidad)) {
    return { error: `La unidad debe ser una de: ${UNIDADES.join(', ')}.` };
  }
  return { cantidad, unidad: normalizarUnidad(unidad) };
}

function leerIdUrl(texto) {
  if (typeof texto !== 'string' || !/^[1-9]\d*$/.test(texto)) return null;
  const id = Number(texto);
  return Number.isSafeInteger(id) ? id : null;
}

router.get('/', requerirAutenticacion, async (req, res, next) => {
  try {
    const items = await listarDespensa(Number(req.usuario.id));
    return res.status(200).json({ items });
  } catch (error) {
    return next(error);
  }
});

router.post('/', requerirAutenticacion, async (req, res, next) => {
  const ingredienteId = req.body?.ingredienteId;
  if (!Number.isSafeInteger(ingredienteId) || ingredienteId <= 0) {
    return res.status(400).json({ error: 'ingredienteId debe ser un entero positivo.' });
  }

  const datos = leerCantidadUnidad(req.body);
  if (datos.error) return res.status(400).json({ error: datos.error });

  try {
    const ingrediente = await anadirIngrediente(Number(req.usuario.id), {
      ingredienteId,
      cantidad: datos.cantidad,
      unidad: datos.unidad,
    });
    if (!ingrediente) {
      return res.status(409).json({ error: 'Este ingrediente ya está en tu despensa.' });
    }
    return res.status(201).json({ ingrediente });
  } catch (error) {
    if (error.code === '23503' && error.constraint === 'fk_despensa_ingrediente') {
      return res.status(404).json({ error: 'El ingrediente no existe en el catálogo.' });
    }
    return next(error);
  }
});

router.patch('/:ingredienteId', requerirAutenticacion, async (req, res, next) => {
  const ingredienteId = leerIdUrl(req.params.ingredienteId);
  if (ingredienteId === null) return res.status(400).json({ error: 'Id de ingrediente inválido.' });

  const datos = leerCantidadUnidad(req.body);
  if (datos.error) return res.status(400).json({ error: datos.error });

  try {
    const ingrediente = await actualizarIngrediente(Number(req.usuario.id), ingredienteId, {
      cantidad: datos.cantidad,
      unidad: datos.unidad,
    });
    if (!ingrediente) return res.status(404).json({ error: 'Este ingrediente no está en tu despensa.' });
    return res.status(200).json({ ingrediente });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:ingredienteId', requerirAutenticacion, async (req, res, next) => {
  const ingredienteId = leerIdUrl(req.params.ingredienteId);
  if (ingredienteId === null) return res.status(400).json({ error: 'Id de ingrediente inválido.' });

  try {
    const quitado = await quitarIngrediente(Number(req.usuario.id), ingredienteId);
    if (!quitado) return res.status(404).json({ error: 'Este ingrediente no está en tu despensa.' });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;
