import { Router } from 'express';
import {
    requerirAutenticacion
} from '../middleware/auth.middleware.js';

const router = Router();

router.get('/me', requerirAutenticacion, (req, res) => {
    return res.status(200).json({
        usuario: req.usuario
    });
});

export default router;