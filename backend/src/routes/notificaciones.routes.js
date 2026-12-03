import { Router } from 'express';
import { requerirAutenticacion } from '../middleware/auth.middleware.js';
import {
    listarNotificaciones,
    contarNoLeidas,
    marcarLeidas,
} from '../services/notificaciones.service.js';

const router = Router();

router.use(requerirAutenticacion);

// 20 notificaciones más recientes
router.get('/', async (req, res, next) => {
    try {
        const notificaciones = await listarNotificaciones(req.usuario.id);
        return res.json({ notificaciones });
    } catch (error) {
        return next(error);
    }
});

// GET del numero de notificaciones
router.get('/no-leidas', async (req, res, next) => {
    try {
        const total = await contarNoLeidas(req.usuario.id);
        return res.json({ total });
    } catch (error) {
        return next(error);
    }
});

router.post('/leidas', async (req, res, next) => {
    try {
        await marcarLeidas(req.usuario.id);
        return res.status(204).send();
    } catch (error) {
        return next(error);
    }
});

export default router;
