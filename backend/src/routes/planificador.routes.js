import { Router } from 'express';
import { requerirAutenticacion } from '../middleware/auth.middleware.js';
import { obtenerMenuSemana, validarFechaInicio, guardarMenuSemana, obtenerPropuestas, generarListaCompra, obtenerListaCompra } from '../services/planificador.services.js';

const router = Router();

router.get('/propuestas', requerirAutenticacion, async (req, res, next) => {
    const permitidos = ['limite', 'personas', 'excluir', 'priorizar_despensa'];

    if (Object.keys(req.query).some((campo) => !permitidos.includes(campo))) {
        return res.status(400).json({
            error: 'Los parámetros permitidos son limite, personas, excluir y priorizar_despensa.',
        });
    }

    const esEnteroPositivo = (valor) =>
        typeof valor === 'string' &&
        /^[1-9]\d*$/.test(valor) &&
        Number.isSafeInteger(Number(valor));

    const limite = req.query.limite ?? '3';
    if (!esEnteroPositivo(limite) || Number(limite) > 14) {
        return res.status(400).json({
            error: 'El límite debe ser un entero entre 1 y 14.',
        });
    }

    let personas;
    if (req.query.personas !== undefined) {
        if (!esEnteroPositivo(req.query.personas) || Number(req.query.personas) > 20) {
            return res.status(400).json({
                error: 'Las personas deben ser un entero entre 1 y 20.',
            });
        }
        personas = Number(req.query.personas);
    }

    let excluir = [];
    if (req.query.excluir !== undefined) {
        const ids = typeof req.query.excluir === 'string'
            ? req.query.excluir.split(',')
            : [];

        if (ids.length > 14 || !ids.every(esEnteroPositivo)) {
            return res.status(400).json({
                error: 'excluir debe ser una lista de ids separados por comas.',
            });
        }
        excluir = ids.map(Number);
    }

    const prioridad = req.query.priorizar_despensa ?? 'true';
    if (!['true', 'false'].includes(prioridad)) {
        return res.status(400).json({
            error: 'priorizar_despensa debe ser true o false.',
        });
    }

    try {
        const propuestas = await obtenerPropuestas(req.usuario.id, {
            limite: Number(limite),
            excluir,
            priorizarDespensa: prioridad === 'true',
            personas,
        });

        return res.status(200).json({ propuestas });
    } catch (error) {
        return next(error);
    }
});

router.get('/:fechaInicio', requerirAutenticacion, async (req, res, next) => {
    const { fechaInicio } = req.params;

    if(!validarFechaInicio(fechaInicio)) {
        return res.status(400).json({
            error: 'La fecha debe tener formato AAAA-MM-DD y ser un lunes.',
        });
    }

    try {
        const menu = await obtenerMenuSemana(req.usuario.id, fechaInicio);

        return res.status(200).json({ menu });
    } catch (error) { 
        return next(error);
    }
});

router.put('/:fechaInicio', requerirAutenticacion, async (req, res, next) => {
    const { fechaInicio } = req.params;
    const { num_personas, platos } = req.body;

    if(!validarFechaInicio(fechaInicio)) {
        return res.status(400).json({
            error: 'La fecha debe tener formato AAAA-MM-DD y ser un lunes.',
        });
    }

    if (!Number.isInteger(num_personas) || num_personas < 1) {
        return res.status(400).json({
            error: 'El número de personas debe de ser al menos 1',
        });
    }

    if (!Array.isArray(platos)) {
        return res.status(400).json({
            error: 'Los platos deben enviarse en un array.',
        });
    }

    for (const plato of platos) {
        if (
            !Number.isInteger(plato.dia) ||
            plato.dia < 1 ||
            plato.dia > 7 ||
            !['comida', 'cena'].includes(plato.franja) ||
            !Number.isInteger(plato.receta_id) ||
            plato.receta_id < 1
        ) {
            return res.status(400).json({
                error: 'Uno o varios platos no son válidos',
            });
        }
    }

    const posiciones = platos.map(
        (plato) => `${plato.dia}-${plato.franja}`
    );

    if (new Set(posiciones).size !== posiciones.length) {
        return res.status(400).json({
            error: 'No puede haber dos recetas en el mismo día y franja',
        });
    }

    try {
        const menu = await guardarMenuSemana(
            req.usuario.id,
            fechaInicio,
            num_personas,
            platos
        );

        return res.status(200).json({ menu });
    } catch (error) {
        return next(error);
    }
});

router.post('/:fechaInicio/lista', requerirAutenticacion, async (req, res, next) => {
    const { fechaInicio } = req.params;
    const usarDespensa = req.body?.usar_despensa ?? true;

    if (!validarFechaInicio(fechaInicio)) {
        return res.status(400).json({
            error: 'La fecha debe tener formato AAAA-MM-DD y ser un lunes.',
        });
    }

    if (typeof usarDespensa !== 'boolean') {
        return res.status(400).json({
            error: 'usar_despensa debe ser true o false.',
        });
    }

    try {
        const lista = await generarListaCompra(req.usuario.id, fechaInicio, usarDespensa);

        if (lista === null) {
            return res.status(404).json({
                error: 'Guarda el menú de esta semana antes de generar la lista.',
            });
        }

        return res.status(200).json({ lista });
    } catch (error) {
        return next(error);
    }
});

router.get('/:fechaInicio/lista', requerirAutenticacion, async (req, res, next) => {
    const { fechaInicio } = req.params;

    if (!validarFechaInicio(fechaInicio)) {
        return res.status(400).json({
            error: 'La fecha debe tener formato AAAA-MM-DD y ser un lunes.',
        });
    }

    try {
        const lista = await obtenerListaCompra(req.usuario.id, fechaInicio);

        return res.status(200).json({ lista });
    } catch (error) {
        return next(error);
    }
});

export default router;