import { Router } from 'express';
import { requerirAutenticacion } from '../middleware/auth.middleware.js';
import {
    buscarUsuarios,
    listarAmigos,
    enviarSolicitud,
    listarSolicitudes,
    aceptarSolicitud,
    eliminarSolicitudPendiente,
    eliminarAmistad,
    compartirReceta,
    listarRecetasCompartidas,
    eliminarRecetaCompartida,
} from '../services/social.service.js';

const router = Router();

router.use(requerirAutenticacion);

router.get('/usuarios', async (req, res, next) => {
    const texto = req.query.q;

    if (
        typeof texto !== 'string' ||
        texto.trim().length < 2 ||
        texto.trim().length > 100
    ) {
        return res.status(400).json({
            error: 'Introduce entre 2 y 100 caracteres para buscar usuarios.'
        });
    }

    try {
        const usuarios = await buscarUsuarios(
            req.usuario.id,
            texto.trim()
        );

        return res.json({ usuarios });
    } catch (error) {
        return next(error);
    }
});

// Gestion de las solicitudes de amistad

router.get('/amigos', async (req, res, next) => {
    try {
        const amigos = await listarAmigos(req.usuario.id);
        return res.json({ amigos });
    } catch (error) {
        return next(error);
    }
});

router.get('/solicitudes', async (req, res, next) => {
    try {
        const solicitudes = await listarSolicitudes(req.usuario.id);
        return res.json(solicitudes);
    } catch (error) {
        return next(error);
    }
});

router.post('/solicitudes', async (req, res, next) => {
    const destinatarioId = req.body?.destinatario_id;

    if (!Number.isSafeInteger(destinatarioId) || destinatarioId <= 0) {
        return res.status(400).json({
            error: 'El destinatario debe tener un identificador válido.'
        });
    }

    if (destinatarioId === req.usuario.id) {
        return res.status(400).json({
            error: 'No puedes enviarte una solicitud a ti mismo.'
        });
    }

    try {
        const solicitud = await enviarSolicitud(
            req.usuario.id,
            destinatarioId
        );

        return res.status(201).json({ solicitud });
    } catch (error) {
        if (
            error.code === '23505' &&
            error.constraint === 'uq_amistades_pareja'
        ) {
            return res.status(409).json({
                error: 'Ya existe una solicitud o una amistad entre ambos usuarios.'
            });
        }

        if (error.code === '23503') {
            return res.status(404).json({
                error: 'No se ha encontrado el usuario.'
            });
        }

        return next(error);
    }
});

router.patch('/solicitudes/:id/aceptar', async (req, res, next) => {
    const solicitudId = Number(req.params.id);

    if (
        !/^\d+$/.test(req.params.id) ||
        !Number.isSafeInteger(solicitudId) ||
        solicitudId <= 0
    ) {
        return res.status(400).json({
            error: 'El identificador de la solicitud no es válido.'
        });
    }

    try {
        const amistad = await aceptarSolicitud(
            solicitudId,
            req.usuario.id
        );

        if (!amistad) {
            return res.status(404).json({
                error: 'No tienes esa solicitud pendiente de aceptar.'
            });
        }

        return res.json({ amistad });
    } catch (error) {
        return next(error);
    }
});


router.delete('/solicitudes/:id', async (req, res, next) => {
    const solicitudId = Number(req.params.id);

    if (
        !/^\d+$/.test(req.params.id) ||
        !Number.isSafeInteger(solicitudId) ||
        solicitudId <= 0
    ) {
        return res.status(400).json({
            error: 'El identificador de la solicitud no es válido.'
        });
    }

    try {
        const solicitud = await eliminarSolicitudPendiente(
            solicitudId,
            req.usuario.id
        );

        if (!solicitud) {
            return res.status(404).json({
                error: 'No tienes esa solicitud pendiente.'
            });
        }

        return res.status(204).send();
    } catch (error) {
        return next(error);
    }
});

router.delete('/amigos/:id', async (req, res, next) => {
    const amistadId = Number(req.params.id);

    if (
        !/^\d+$/.test(req.params.id) ||
        !Number.isSafeInteger(amistadId) ||
        amistadId <= 0
    ) {
        return res.status(400).json({
            error: 'El identificador de la amistad no es válido.'
        });
    }

    try {
        const amistad = await eliminarAmistad(
            amistadId,
            req.usuario.id
        );

        if (!amistad) {
            return res.status(404).json({
                error: 'No se ha encontrado esa amistad en tu cuenta.'
            });
        }

        return res.status(204).send();
    } catch (error) {
        return next(error);
    }
});


// Compartir recetas entre amigos

router.post('/recetas-compartidas', async (req, res, next) => {
    const receptorId = req.body?.receptor_id;
    const recetaId = req.body?.receta_id;

    if (
        !Number.isSafeInteger(receptorId) ||
        receptorId <= 0 ||
        !Number.isSafeInteger(recetaId) ||
        recetaId <= 0
    ) {
        return res.status(400).json({
            error: 'Indica un receptor y una receta válidos.'
        });
    }

    if (receptorId === req.usuario.id) {
        return res.status(400).json({
            error: 'No puedes compartir una receta contigo mismo.'
        });
    }

    try {
        const envio = await compartirReceta(
            req.usuario.id,
            receptorId,
            recetaId
        );

        if (!envio) {
            return res.status(403).json({
                error: 'Solo puedes compartir recetas con tus amigos.'
            });
        }

        return res.status(201).json({ envio });
    } catch (error) {
        if (error.code === '23503') {
            return res.status(404).json({
                error: 'No se ha encontrado la receta o el usuario.'
            });
        }

        return next(error);
    }
});

router.get('/recetas-compartidas', async (req, res, next) => {
    const textoPagina = req.query.pagina ?? '1';
    const pagina = Number(textoPagina);

    if (
        typeof textoPagina !== 'string' ||
        !/^[1-9]\d*$/.test(textoPagina) ||
        !Number.isSafeInteger(pagina)
    ) {
        return res.status(400).json({
            error: 'La página debe ser un entero positivo.'
        });
    }

    try {
        const resultado = await listarRecetasCompartidas(
            req.usuario.id,
            pagina
        );

        return res.json(resultado);
    } catch (error) {
        return next(error);
    }
});

router.delete('/recetas-compartidas/:id', async (req, res, next) => {
    const envioId = Number(req.params.id);

    if (
        !/^[1-9]\d*$/.test(req.params.id) ||
        !Number.isSafeInteger(envioId)
    ) {
        return res.status(400).json({
            error: 'El identificador del envío no es válido.'
        });
    }

    try {
        const eliminado = await eliminarRecetaCompartida(
            envioId,
            req.usuario.id
        );

        if (!eliminado) {
            return res.status(404).json({
                error: 'No se ha encontrado ese envío en tus recibidas.'
            });
        }

        return res.status(204).send();
    } catch (error) {
        return next(error);
    }
});

export default router;