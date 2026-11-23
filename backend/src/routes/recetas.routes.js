import { Router } from 'express';
import { obtenerReceta, listarRecetas, crearReceta, eliminarReceta, editarReceta } from '../services/recetas.service.js';

import { requerirAutenticacion } from '../middleware/auth.middleware.js';

// Importar multer y sharp para manejo de imágenes de una receta
import { pool } from '../db.js';
import {
    recibirImagenReceta,
    guardarImagenReceta
} from '../middleware/imagen-receta.middleware.js';



const router = Router();

function esEnteroPositivo(n) {
  return Number.isInteger(n) && n > 0;
}

function recetaValida({ titulo, raciones, tiempo_preparacion_min, dificultad, pasos, categorias = [], ingredientes }) {
  if (typeof titulo !== 'string' || titulo.trim() === '' || titulo.trim().length > 200) {
    return 'El título es obligatorio y tiene un máximo de 200 caracteres.';
  }
  if (!Number.isInteger(raciones) || raciones < 1 || raciones > 100) {
    return 'Las raciones deben ser un entero entre 1 y 100';
  }
  if (!Number.isInteger(tiempo_preparacion_min) || tiempo_preparacion_min < 0 || tiempo_preparacion_min > 10000) {
    return 'El tiempo debe ser un entero entre 0 y 10000 minutos';
  }
  if (!['facil', 'media', 'dificil'].includes(dificultad)) {
    return 'La dificultad debe ser facil, media o dificil';
  }
  if (!Array.isArray(pasos) || pasos.length === 0 || pasos.length > 50) {
    return 'Añade entre 1 y 50 pasos';
  }

  // Validación de pasos
  const idsPasos = new Set();
  for (const paso of pasos) {
    const esTexto = typeof paso === 'string';

    if (
      !esTexto &&
      (
        paso === null ||
        typeof paso !== 'object' ||
        Array.isArray(paso)
      )
    ) {
      return 'Cada paso debe contener unas instrucciones válidas.';
    }

    const instruccion = esTexto ? paso : paso.instruccion;

    if (
      typeof instruccion !== 'string' ||
      instruccion.trim() === '' ||
      instruccion.trim().length > 1000
    ) {
      return 'Cada paso debe tener entre 1 y 1000 caracteres.';
    }

    if (!esTexto) {
      if (
        Object.keys(paso).some(
          (campo) => ![
            'id',
            'instruccion',
            'temporizador_segundos',
          ].includes(campo)
        )
      ) {
        return 'El paso contiene campos no admitidos.';
      }

      if (paso.id !== undefined && paso.id !== null) {
        if (
          !Number.isSafeInteger(paso.id) ||
          paso.id <= 0 ||
          idsPasos.has(paso.id)
        ) {
          return 'Los identificadores de los pasos no son válidos.';
        }

        idsPasos.add(paso.id);
      }

      const tiempo = paso.temporizador_segundos;

      if (
        tiempo !== undefined &&
        tiempo !== null &&
        (
          !Number.isInteger(tiempo) ||
          tiempo <= 0 ||
          tiempo > 2147483647
        )
      ) {
        return 'El tiempo del paso debe ser un entero positivo de segundos.';
      }
    }
  }




  if (!Array.isArray(categorias) || categorias.length > 10 || !categorias.every((c) => Number.isInteger(c) && c > 0)) {
    return 'Las categorías deben ser un array de máximo 10 ids' ;
  }
  if (!Array.isArray(ingredientes) || ingredientes.length === 0 || ingredientes.length > 50) {
    return 'Añade entre 1 a 50 ingredientes';
  }
  if (!ingredientes.every((i) => typeof i?.nombre === 'string' && i.nombre.trim() !== '' && i.nombre.trim().length <= 25)) {
    return 'Cada ingrediente necesita un nombre de entre 1 y 25 caracteres';
  }
  return null;
}

router.get('/', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const pagina = Number(req.query.pagina ?? 1);
  const limite = Number(req.query.limite ?? 4);
  const tiempoMax = req.query.tiempo_max === undefined ? null : Number(req.query.tiempo_max);
  const kcalMax = req.query.kcal_max === undefined ? null : Number(req.query.kcal_max);

  // Validar autor_id si está presente
  const autorParametro = req.query.autor_id;
  let autorId = null;

  if (autorParametro !== undefined) {
    if (
      typeof autorParametro !== 'string' ||
      !/^[1-9]\d*$/.test(autorParametro) ||
      !Number.isSafeInteger(Number(autorParametro))
    ) {
      return res.status(400).json({ error: 'autor_id inválido' });
    }

    autorId = Number(autorParametro);
  }


  let categorias = req.query.categoria ?? [];
  if (!Array.isArray(categorias)) categorias = [categorias];
  categorias = categorias.map(Number);

  if (!esEnteroPositivo(pagina) || !esEnteroPositivo(limite)) {
    return res.status(400).json({ error: 'parámetros numéricos inválidos' });
  }
  if (tiempoMax !== null && !esEnteroPositivo(tiempoMax)) {
    return res.status(400).json({ error: 'parámetros numéricos inválidos' });
  }
  if (kcalMax !== null && !esEnteroPositivo(kcalMax)) {
    return res.status(400).json({ error: 'parametros numericos inválidos'})
  }
  if (!categorias.every(esEnteroPositivo)) {
    return res.status(400).json({ error: 'categoria inválida' });
  }

  const resultado = await listarRecetas({
    q,
    categorias,
    tiempoMax,
    kcalMax,
    autorId,
    pagina,
    limite: Math.min(limite, 50),
  });


  res.json(resultado);
});



router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'id inválido' });
  }
  const receta = await obtenerReceta(id);
  if (!receta) {
    return res.status(404).json({ error: 'Receta no encontrada' });
  }
  res.json(receta);
});

router.post('/', requerirAutenticacion, async (req, res) => {
  const { titulo, descripcion, raciones, tiempo_preparacion_min, dificultad, pasos, categorias = [], ingredientes, } = req.body ?? {};

  const mensaje = recetaValida(req.body ?? {});
  if (mensaje) {
    return res.status(400).json({error: mensaje});
  }

  try {
    const id = await crearReceta(req.usuario.id, {
      titulo: titulo.trim(),
      descripcion: typeof descripcion === 'string' && descripcion.trim() !== '' ? descripcion.trim() : null,
      raciones,
      tiempo_preparacion_min,
      dificultad,
      pasos,
      categorias,
      ingredientes,
    });

    res.status(201).json({ id });
  } catch (error) {
    if (error.codigo === 'PASO_INVALIDO') {
      return res.status(400).json({
        error: error.message,
      });
    }

    if (error.codigo === 'INGREDIENTE_NO_EXISTE') {
      return res.status(400).json({
        error: `"${error.ingrediente}" no parece un ingrediente válido`,
      });
    }

    if (error.codigo === 'SERVICIO_NO_DISPONIBLE') {
      return res.status(503).json({
        error: 'No se pudo comprobar un ingrediente ahora mismo. Inténtalo de nuevo en unos minutos.',
      });
    }

    throw error;
  }
});

router.delete('/:id', requerirAutenticacion, async (req, res) => {
  const id = Number(req.params.id);
  if (!esEnteroPositivo(id)) {
    return res.status(400).json({error: 'id inválido'});
  }

  const resultado = await eliminarReceta(id, req.usuario.id);

  if (resultado === 'no_existe') {
    return res.status(404).json({error: 'Receta no encontrada'});
  }

  if (resultado === 'no_propietario') {
    return res.status(403).json({error: 'Solo el autor puede eliminar su receta'});
  }
  res.status(204).send();
});

router.put('/:id', requerirAutenticacion, async (req, res) => {
  const id = Number(req.params.id);
  if (!esEnteroPositivo(id)) {
    return res.status(400).json({ error: 'id inválido' });
  }

  const { titulo, descripcion, raciones, tiempo_preparacion_min, dificultad, pasos, categorias = [], ingredientes } = req.body ?? {};

  const mensaje = recetaValida(req.body ?? {});
  if (mensaje) {
    return res.status(400).json({ error: mensaje });
  }

  try {
    const resultado = await editarReceta(id, req.usuario.id, {
      titulo: titulo.trim(),
      descripcion: typeof descripcion === 'string' && descripcion.trim() !== '' ? descripcion.trim() : null,
      raciones,
      tiempo_preparacion_min,
      dificultad,
      pasos,
      categorias,
      ingredientes,
    });

    if (resultado === 'no_existe') {
      return res.status(404).json({error: 'Receta no encontrada'});
    }
    if (resultado === 'no_propietario') {
      return res.status(403).json({error: 'Solo el autor puede editar su receta'});
    }
    res.json({id});
    } catch (error) {
      if (error.codigo === 'PASO_INVALIDO') {
        return res.status(400).json({
          error: error.message,
        });
      }

      if (error.codigo === 'INGREDIENTE_NO_EXISTE') {
        return res.status(400).json({
          error: `"${error.ingrediente}" no parece un ingrediente válido`,
        });
      }

      if (error.codigo === 'SERVICIO_NO_DISPONIBLE') {
        return res.status(503).json({
          error: 'No se pudo comprobar un ingrediente ahora mismo. Inténtalo de nuevo en unos minutos.',
        });
      }

      throw error;
    }
});

// Rutas para subir y guardar la imagen de una receta
router.post(
    '/:id/imagen',
    requerirAutenticacion,

    async (req, res, next) => {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                error: 'Identificador de receta inválido.'
            });
        }

        try {
            const resultado = await pool.query(
                `SELECT autor_id
                 FROM public.recetas
                 WHERE id = $1`,
                [id]
            );

            const receta = resultado.rows[0];

            if (!receta) {
                return res.status(404).json({
                    error: 'Receta no encontrada.'
                });
            }

            if (receta.autor_id !== req.usuario.id) {
                return res.status(403).json({
                    error: 'Solo el autor puede cambiar la imagen.'
                });
            }

            req.recetaId = id;
            return next();
        } catch (error) {
            return next(error);
        }
    },

    recibirImagenReceta,
    guardarImagenReceta,

    async (req, res, next) => {
        const imagenUrl = `/api/recetas/${req.recetaId}/imagen`;

        try {
            const resultado = await pool.query(
                `UPDATE public.recetas
                 SET imagen_datos = $1,
                     imagen_url = $2,
                     actualizado_en = CURRENT_TIMESTAMP
                 WHERE id = $3
                   AND autor_id = $4
                 RETURNING id, imagen_url`,
                [
                    req.imagenRecetaGuardada.datos,
                    imagenUrl,
                    req.recetaId,
                    req.usuario.id
                ]
            );

            if (resultado.rows.length === 0) {
                return res.status(404).json({
                    error: 'La receta ya no está disponible para modificarla.'
                });
            }

            return res.status(200).json({
                message: 'Imagen de la receta actualizada correctamente.',
                receta: resultado.rows[0]
            });
        } catch (error) {
            return next(error);
        }
    }
);

router.get('/:id/imagen', async (req, res, next) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            error: 'Identificador de receta inválido.'
        });
    }

    try {
        const resultado = await pool.query(
            `SELECT imagen_datos
             FROM public.recetas
             WHERE id = $1`,
            [id]
        );

        const imagen = resultado.rows[0]?.imagen_datos;

        if (!imagen) {
            return res.status(404).json({
                error: 'No hay una imagen almacenada para esta receta.'
            });
        }

        return res
            .set({
                'Content-Type': 'image/webp',
                'Cache-Control': 'no-store',
                'X-Content-Type-Options': 'nosniff'
            })
            .send(imagen);
    } catch (error) {
        return next(error);
    }
});

export default router;