import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  cadenas: new Map(),
  query: vi.fn(),
  requerirAutenticacion: vi.fn(),
  obtenerReceta: vi.fn(),
  listarRecetas: vi.fn(),
  crearReceta: vi.fn(),
  eliminarReceta: vi.fn(),
  editarReceta: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => {
    const router = {};
    for (const metodo of ['get', 'post', 'put', 'delete']) {
      router[metodo] = (ruta, ...handlers) => {
        simulados.rutas.set(`${metodo} ${ruta}`, handlers.at(-1));
        simulados.cadenas.set(`${metodo} ${ruta}`, handlers);
      };
    }
    return router;
  },
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: simulados.requerirAutenticacion,
}));

vi.mock('../../src/db.js', () => ({ pool: { query: simulados.query } }));

vi.mock('../../src/services/recetas.service.js', () => ({
  obtenerReceta: simulados.obtenerReceta,
  listarRecetas: simulados.listarRecetas,
  crearReceta: simulados.crearReceta,
  eliminarReceta: simulados.eliminarReceta,
  editarReceta: simulados.editarReceta,
}));

const { recibirImagenReceta, guardarImagenReceta } = await import('../../src/middleware/imagen-receta.middleware.js');
await import('../../src/routes/recetas.routes.js');

const receta = {
  titulo: '  Tortilla  ',
  descripcion: '   ',
  raciones: 2,
  tiempo_preparacion_min: 20,
  dificultad: 'facil',
  pasos: ['Batir los huevos'],
  categorias: [1],
  ingredientes: [{ nombre: 'Huevo', cantidad: 2, unidad: 'ud' }],
};

let res;

const ejecutar = (clave, req) => simulados.rutas.get(clave)(req, res);

const preparar = () => {
  vi.resetAllMocks();
  res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
  };
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

describe('GET /recetas', () => {
  it('convierte los filtros a número y limita el tamaño de página a 50', async () => {
    simulados.listarRecetas.mockResolvedValue({ items: [] });

    await ejecutar('get /', {
      query: { q: ' pasta ', tiempo_max: '30', categoria: ['2', '5'], limite: '500' },
    });

    expect(simulados.listarRecetas).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'pasta', tiempoMax: 30, categorias: [2, 5], pagina: 1, limite: 50 })
    );
  });

  it('responde 400 con parámetros inválidos', async () => {
    for (const query of [{ pagina: '0' }, { tiempo_max: 'x' }, { categoria: 'x' }]) {
      reiniciar();

      await ejecutar('get /', { query });

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados.listarRecetas).not.toHaveBeenCalled();
    }
  });
});

describe('GET /recetas/:id', () => {
  it('responde 400 con un id inválido, responde 404 si la receta no existe y devuelve la receta si existe', async () => {
    await ejecutar('get /:id', { params: { id: 'abc' } });

    expect(res.status).toHaveBeenCalledWith(400);

    reiniciar();

    simulados.obtenerReceta.mockResolvedValue(null);

    await ejecutar('get /:id', { params: { id: '9' } });

    expect(res.status).toHaveBeenCalledWith(404);

    reiniciar();

    simulados.obtenerReceta.mockResolvedValue({ id: 9 });

    await ejecutar('get /:id', { params: { id: '9' } });

    expect(res.json).toHaveBeenCalledWith({ id: 9 });
  });
});

describe('POST /recetas', () => {
  const peticion = (body = receta) => ({ usuario: { id: 7 }, body });

  it('crea la receta del usuario autenticado con los textos normalizados', async () => {
    simulados.crearReceta.mockResolvedValue(42);

    await ejecutar('post /', peticion());

    expect(simulados.crearReceta).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ titulo: 'Tortilla', descripcion: null })
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ id: 42 });
  });

  it('responde 400 y no crea nada si la receta viene', async () => {
    for (const [_caso, cambio] of [
      ['sin título', { titulo: ' ' }],
      ['con 0 raciones', { raciones: 0 }],
      ['con dificultad desconocida', { dificultad: 'extrema' }],
      ['sin pasos', { pasos: [] }],
      ['con un ingrediente de nombre demasiado largo', { ingredientes: [{ nombre: 'a'.repeat(26) }] }],
    ]) {
      reiniciar();

      await ejecutar('post /', peticion({ ...receta, ...cambio }));

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados.crearReceta).not.toHaveBeenCalled();
    }
  });

  it('propaga los errores inesperados', async () => {
    const error = new Error('Fallo');
    simulados.crearReceta.mockRejectedValue(error);

    await expect(ejecutar('post /', peticion())).rejects.toBe(error);
  });

  it('traduce el error a con su mensaje', async () => {
    for (const [codigo, estado, mensaje] of [
      ['INGREDIENTE_NO_EXISTE', 400, 'Xyzzy'],
      ['SERVICIO_NO_DISPONIBLE', 503, 'Inténtalo de nuevo'],
    ]) {
      reiniciar();

      simulados.crearReceta.mockRejectedValue({ codigo, ingrediente: 'Xyzzy' });

      await ejecutar('post /', peticion());

      expect(res.status).toHaveBeenCalledWith(estado);
      expect(res.json).toHaveBeenCalledWith({ error: expect.stringContaining(mensaje) });
    }
  });
});

describe('PUT /recetas/:id', () => {
  const peticion = (body = receta) => ({ params: { id: '9' }, usuario: { id: 7 }, body });

  it('responde 400 si el id o el cuerpo no son válidos, sin editar nada', async () => {
    await ejecutar('put /:id', { ...peticion(), params: { id: 'abc' } });
    await ejecutar('put /:id', peticion({ ...receta, pasos: [] }));

    expect(res.status).toHaveBeenNthCalledWith(1, 400);
    expect(res.status).toHaveBeenNthCalledWith(2, 400);
    expect(simulados.editarReceta).not.toHaveBeenCalled();
  });

  it('traduce el error a', async () => {
    for (const [codigo, estado] of [
      ['INGREDIENTE_NO_EXISTE', 400],
      ['SERVICIO_NO_DISPONIBLE', 503],
    ]) {
      reiniciar();

      simulados.editarReceta.mockRejectedValue({ codigo, ingrediente: 'Xyzzy' });

      await ejecutar('put /:id', peticion());

      expect(res.status).toHaveBeenCalledWith(estado);
    }
  });

  it('propaga los errores inesperados y edita la receta si el usuario es su autor', async () => {
    const error = new Error('Fallo');
    simulados.editarReceta.mockRejectedValue(error);

    await expect(ejecutar('put /:id', peticion())).rejects.toBe(error);

    reiniciar();

    simulados.editarReceta.mockResolvedValue('editada');

    await ejecutar('put /:id', peticion());

    expect(simulados.editarReceta).toHaveBeenCalledWith(9, 7, expect.objectContaining({ titulo: 'Tortilla' }));
    expect(res.json).toHaveBeenCalledWith({ id: 9 });
  });

  it('responde según el resultado del servicio: ->', async () => {
    for (const [resultado, codigo] of [
      ['no_existe', 404],
      ['no_propietario', 403],
    ]) {
      reiniciar();

      simulados.editarReceta.mockResolvedValue(resultado);

      await ejecutar('put /:id', peticion());

      expect(res.status).toHaveBeenCalledWith(codigo);
    }
  });
});

describe('DELETE /recetas/:id', () => {
  const peticion = { params: { id: '9' }, usuario: { id: 7 } };

  it('responde 400 si el id no es válido', async () => {
    await ejecutar('delete /:id', { ...peticion, params: { id: 'abc' } });

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('responde según el resultado del servicio: ->', async () => {
    for (const [resultado, codigo] of [
      ['no_existe', 404],
      ['no_propietario', 403],
      ['eliminada', 204],
    ]) {
      reiniciar();

      simulados.eliminarReceta.mockResolvedValue(resultado);

      await ejecutar('delete /:id', peticion);

      expect(simulados.eliminarReceta).toHaveBeenCalledWith(9, 7);
      expect(res.status).toHaveBeenCalledWith(codigo);
    }
  });
});
describe('GET /recetas: autor y kcal', () => {
  it('filtra por autor y kcal máximas, y rechaza un autor_id o unas kcal_max inválidos', async () => {
    simulados.listarRecetas.mockResolvedValue({ items: [] });

    await ejecutar('get /', { query: { autor_id: '4', kcal_max: '500' } });
    expect(simulados.listarRecetas).toHaveBeenCalledWith(expect.objectContaining({ autorId: 4, kcalMax: 500 }));

    await ejecutar('get /', { query: { autor_id: ['1', '2'] } });
    await ejecutar('get /', { query: { autor_id: '0' } });
    await ejecutar('get /', { query: { autor_id: '9007199254740993' } });
    await ejecutar('get /', { query: { kcal_max: 'x' } });

    expect(res.status.mock.calls).toEqual([[400], [400], [400], [400]]);
    expect(res.json).toHaveBeenCalledWith({ error: 'autor_id inválido' });
    expect(res.json).toHaveBeenLastCalledWith({ error: 'parametros numericos inválidos' });
    expect(simulados.listarRecetas).toHaveBeenCalledTimes(1);
  });
});

describe('POST y PUT /recetas: pasos y validación', () => {
  const peticion = (body, params) => ({ params, usuario: { id: 7 }, body });

  it('acepta pasos como objetos con id y temporizador, y guarda la descripción recortada al crear y al editar, responde 400 con el mensaje de cada regla incumplida, sin guardar nada y traduce PASO_INVALIDO del servicio a 400 con su mensaje, al crear y al editar', async () => {
    {
      const pasos = [
        { id: 1, instruccion: 'Batir los huevos', temporizador_segundos: 60 },
        { id: null, instruccion: 'Cuajar', temporizador_segundos: null },
      ];
      const cuerpo = { ...receta, descripcion: ' Muy rica ', pasos };
      simulados.crearReceta.mockResolvedValue(42);
      simulados.editarReceta.mockResolvedValue('editada');

      await ejecutar('post /', peticion(cuerpo));
      await ejecutar('put /:id', peticion(cuerpo, { id: '9' }));

      expect(simulados.crearReceta).toHaveBeenCalledWith(7, expect.objectContaining({ descripcion: 'Muy rica', pasos }));
      expect(simulados.editarReceta).toHaveBeenCalledWith(9, 7, expect.objectContaining({ descripcion: 'Muy rica', pasos }));
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenLastCalledWith({ id: 9 });
    }

    reiniciar();

    const paso = (cambios) => ({ instruccion: 'Batir', ...cambios });
    const casos = [
      [{ tiempo_preparacion_min: -1 }, 'El tiempo debe ser un entero entre 0 y 10000 minutos'],
      [{ pasos: [null] }, 'Cada paso debe contener unas instrucciones válidas.'],
      [{ pasos: [5] }, 'Cada paso debe contener unas instrucciones válidas.'],
      [{ pasos: [['Batir']] }, 'Cada paso debe contener unas instrucciones válidas.'],
      [{ pasos: [' '] }, 'Cada paso debe tener entre 1 y 1000 caracteres.'],
      [{ pasos: [paso({ instruccion: 5 })] }, 'Cada paso debe tener entre 1 y 1000 caracteres.'],
      [{ pasos: ['a'.repeat(1001)] }, 'Cada paso debe tener entre 1 y 1000 caracteres.'],
      [{ pasos: [paso({ foto: 'x' })] }, 'El paso contiene campos no admitidos.'],
      [{ pasos: [paso({ id: '1' })] }, 'Los identificadores de los pasos no son válidos.'],
      [{ pasos: [paso({ id: 0 })] }, 'Los identificadores de los pasos no son válidos.'],
      [{ pasos: [paso({ id: 1 }), paso({ id: 1 })] }, 'Los identificadores de los pasos no son válidos.'],
      [{ pasos: [paso({ temporizador_segundos: 1.5 })] }, 'El tiempo del paso debe ser un entero positivo de segundos.'],
      [{ pasos: [paso({ temporizador_segundos: 0 })] }, 'El tiempo del paso debe ser un entero positivo de segundos.'],
      [{ pasos: [paso({ temporizador_segundos: 2147483648 })] }, 'El tiempo del paso debe ser un entero positivo de segundos.'],
      [{ categorias: 'x' }, 'Las categorías deben ser un array de máximo 10 ids'],
      [{ categorias: Array.from({ length: 11 }, (_, i) => i + 1) }, 'Las categorías deben ser un array de máximo 10 ids'],
      [{ categorias: [0] }, 'Las categorías deben ser un array de máximo 10 ids'],
      [{ ingredientes: undefined }, 'Añade entre 1 a 50 ingredientes'],
      [{ ingredientes: [] }, 'Añade entre 1 a 50 ingredientes'],
      [{ ingredientes: Array.from({ length: 51 }, () => ({ nombre: 'Huevo' })) }, 'Añade entre 1 a 50 ingredientes'],
    ];

    for (const [cambio, mensaje] of casos) {
      res.json.mockClear();
      await ejecutar('post /', peticion({ ...receta, ...cambio }));
      expect(res.json).toHaveBeenCalledWith({ error: mensaje });
    }

    await ejecutar('post /', peticion(undefined));
    await ejecutar('put /:id', peticion(undefined, { id: '9' }));
    expect(res.json).toHaveBeenLastCalledWith({ error: 'El título es obligatorio y tiene un máximo de 200 caracteres.' });
    expect(res.status).toHaveBeenCalledTimes(casos.length + 2);
    expect(simulados.crearReceta).not.toHaveBeenCalled();
    expect(simulados.editarReceta).not.toHaveBeenCalled();

    reiniciar();

    {
      const error = { codigo: 'PASO_INVALIDO', message: 'Los identificadores de los pasos no son válidos para esta receta.' };
      simulados.crearReceta.mockRejectedValue(error);
      simulados.editarReceta.mockRejectedValue(error);

      await ejecutar('post /', peticion(receta));
      await ejecutar('put /:id', peticion(receta, { id: '9' }));

      expect(res.status.mock.calls).toEqual([[400], [400]]);
      expect(res.json).toHaveBeenNthCalledWith(1, { error: error.message });
      expect(res.json).toHaveBeenNthCalledWith(2, { error: error.message });
    }
  });
});

describe('POST /recetas/:id/imagen', () => {
  const cadena = () => simulados.cadenas.get('post /:id/imagen');
  const peticion = (id) => ({ params: { id }, usuario: { id: 7 } });

  it('solo deja cambiar la imagen al autor, la guarda y pasa los errores a next', async () => {
    const [autenticacion, comprobar, recibir, guardar, actualizar] = cadena();
    const next = vi.fn();
    expect([autenticacion, recibir, guardar])
      .toEqual([simulados.requerirAutenticacion, recibirImagenReceta, guardarImagenReceta]);

    await comprobar(peticion('abc'), res, next);
    simulados.query.mockResolvedValueOnce({ rows: [] });
    await comprobar(peticion('5'), res, next);
    simulados.query.mockResolvedValueOnce({ rows: [{ autor_id: 8 }] });
    await comprobar(peticion('5'), res, next);
    expect(res.status.mock.calls).toEqual([[400], [404], [403]]);
    expect(next).not.toHaveBeenCalled();

    const req = peticion('5');
    simulados.query.mockResolvedValueOnce({ rows: [{ autor_id: 7 }] });
    await comprobar(req, res, next);
    expect(simulados.query).toHaveBeenLastCalledWith(expect.stringContaining('SELECT autor_id'), [5]);
    expect(req.recetaId).toBe(5);
    expect(next).toHaveBeenLastCalledWith();

    const datos = Buffer.from('webp');
    const guardada = { ...req, imagenRecetaGuardada: { datos } };
    simulados.query.mockResolvedValueOnce({ rows: [{ id: 5, imagen_url: '/api/recetas/5/imagen?v=1' }] });
    await actualizar(guardada, res, next);
    expect(simulados.query).toHaveBeenLastCalledWith(
      expect.stringContaining('UPDATE public.recetas'),
      [datos, expect.stringMatching(/^\/api\/recetas\/5\/imagen\?v=\d+$/), 5, 7]
    );
    expect(res.status).toHaveBeenLastCalledWith(200);
    expect(res.json).toHaveBeenLastCalledWith({
      message: 'Imagen de la receta actualizada correctamente.',
      receta: { id: 5, imagen_url: '/api/recetas/5/imagen?v=1' },
    });

    simulados.query.mockResolvedValueOnce({ rows: [] });
    await actualizar(guardada, res, next);
    expect(res.status).toHaveBeenLastCalledWith(404);

    const error = new Error('BD caída');
    simulados.query.mockRejectedValue(error);
    await comprobar(peticion('5'), res, next);
    await actualizar(guardada, res, next);
    expect(next.mock.calls.slice(-2)).toEqual([[error], [error]]);
  });
});

describe('GET /recetas/:id/imagen', () => {
  it('envía la imagen guardada como webp, responde 400 o 404 si no puede y pasa los errores a next', async () => {
    const descargar = simulados.cadenas.get('get /:id/imagen').at(-1);
    const next = vi.fn();
    const imagen = Buffer.from('webp');

    await descargar({ params: { id: '0' } }, res, next);
    simulados.query.mockResolvedValueOnce({ rows: [] });
    await descargar({ params: { id: '5' } }, res, next);
    expect(res.status.mock.calls).toEqual([[400], [404]]);

    simulados.query.mockResolvedValueOnce({ rows: [{ imagen_datos: imagen }] });
    await descargar({ params: { id: '5' } }, res, next);
    expect(simulados.query).toHaveBeenLastCalledWith(expect.stringContaining('SELECT imagen_datos'), [5]);
    expect(res.set).toHaveBeenCalledWith(expect.objectContaining({ 'Content-Type': 'image/webp' }));
    expect(res.send).toHaveBeenCalledWith(imagen);

    const error = new Error('BD caída');
    simulados.query.mockRejectedValueOnce(error);
    await descargar({ params: { id: '5' } }, res, next);
    expect(next).toHaveBeenCalledWith(error);
  });
});
