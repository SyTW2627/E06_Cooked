import { Router } from 'express';
import { requerirAutenticacion } from '../middleware/auth.middleware.js';
import {
    crearTokenAcceso,
    verificarTokenAcceso,
    duracionTokenSegundos,
} from '../services/tokens.service.js';

const router = Router();

router.post('/renovar', requerirAutenticacion, (req, res, next) => {
    try {
        const token = crearTokenAcceso(
            req.usuario.id,
            req.auth.versionSesion
        );

        const datos = verificarTokenAcceso(token);

        return res.json({
            message: 'Sesión renovada correctamente.',
            token,
            token_type: 'Bearer',
            expires_in: duracionTokenSegundos,
            expires_at: new Date(datos.exp * 1000).toISOString(),
            usuario: req.usuario,
        });
    } catch (error) {
        return next(error);
    }
});

export default router;