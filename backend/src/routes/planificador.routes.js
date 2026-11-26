import { Router } from 'express';
import { requerirAutenticacion } from '../middleware/auth.middleware.js';
import { obtenerMenuSemana, validarFechaInicio, guardarMenuSemana } from '../services/planificador.services.js';

const router = Router();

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

export default router;