import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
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
      };
    }
    return router;
  },
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: vi.fn(),
}));

vi.mock('../../src/services/recetas.service.js', () => ({
  obtenerReceta: simulados.obtenerReceta,
  listarRecetas: simulados.listarRecetas,
  crearReceta: simulados.crearReceta,
  eliminarReceta: simulados.eliminarReceta,
  editarReceta: simulados.editarReceta,
}));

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

beforeEach(() => {
  vi.resetAllMocks();
  res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
  };
});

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

  it.each([{ pagina: '0' }, { tiempo_max: 'x' }, { categoria: 'x' }])(
    'responde 400 con parámetros inválidos %j',
    async (query) => {
      await ejecutar('get /', { query });

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados.listarRecetas).not.toHaveBeenCalled();
    }
  );
});

describe('GET /recetas/:id', () => {
  it('responde 400 con un id inválido', async () => {
    await ejecutar('get /:id', { params: { id: 'abc' } });

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('responde 404 si la receta no existe', async () => {
    simulados.obtenerReceta.mockResolvedValue(null);

    await ejecutar('get /:id', { params: { id: '9' } });

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('devuelve la receta si existe', async () => {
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

  it.each([
    ['sin título', { titulo: ' ' }],
    ['con 0 raciones', { raciones: 0 }],
    ['con dificultad desconocida', { dificultad: 'extrema' }],
    ['sin pasos', { pasos: [] }],
    ['con un ingrediente de nombre demasiado largo', { ingredientes: [{ nombre: 'a'.repeat(26) }] }],
  ])('responde 400 y no crea nada si la receta viene %s', async (_caso, cambio) => {
    await ejecutar('post /', peticion({ ...receta, ...cambio }));

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.crearReceta).not.toHaveBeenCalled();
  });

  it('propaga los errores inesperados', async () => {
    const error = new Error('Fallo');
    simulados.crearReceta.mockRejectedValue(error);

    await expect(ejecutar('post /', peticion())).rejects.toBe(error);
  });

  it('responde 400 con el nombre del ingrediente si no existe', async () => {
    simulados.crearReceta.mockRejectedValue({ codigo: 'INGREDIENTE_NO_EXISTE', ingrediente: 'Xyzzy' });

    await ejecutar('post /', peticion());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: expect.stringContaining('Xyzzy') });
  });

  it('responde 503 si los servicios de ingredientes no están disponibles', async () => {
    simulados.crearReceta.mockRejectedValue({ codigo: 'SERVICIO_NO_DISPONIBLE' });

    await ejecutar('post /', peticion());

    expect(res.status).toHaveBeenCalledWith(503);
  });
});

describe('PUT /recetas/:id', () => {
  const peticion = (body = receta) => ({ params: { id: '9' }, usuario: { id: 7 }, body });

  it('responde 400 si el id no es válido', async () => {
    await ejecutar('put /:id', { ...peticion(), params: { id: 'abc' } });

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it.each([
    ['INGREDIENTE_NO_EXISTE', 400],
    ['SERVICIO_NO_DISPONIBLE', 503],
  ])('traduce el error %s a %i', async (codigo, estado) => {
    simulados.editarReceta.mockRejectedValue({ codigo, ingrediente: 'Xyzzy' });

    await ejecutar('put /:id', peticion());

    expect(res.status).toHaveBeenCalledWith(estado);
  });

  it('propaga los errores inesperados', async () => {
    const error = new Error('Fallo');
    simulados.editarReceta.mockRejectedValue(error);

    await expect(ejecutar('put /:id', peticion())).rejects.toBe(error);
  });

  it('edita la receta si el usuario es su autor', async () => {
    simulados.editarReceta.mockResolvedValue('editada');

    await ejecutar('put /:id', peticion());

    expect(simulados.editarReceta).toHaveBeenCalledWith(9, 7, expect.objectContaining({ titulo: 'Tortilla' }));
    expect(res.json).toHaveBeenCalledWith({ id: 9 });
  });

  it('responde 400 si el cuerpo no es válido', async () => {
    await ejecutar('put /:id', peticion({ ...receta, pasos: [] }));

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.editarReceta).not.toHaveBeenCalled();
  });

  it.each([
    ['no_existe', 404],
    ['no_propietario', 403],
  ])('responde según el resultado del servicio: %s -> %i', async (resultado, codigo) => {
    simulados.editarReceta.mockResolvedValue(resultado);

    await ejecutar('put /:id', peticion());

    expect(res.status).toHaveBeenCalledWith(codigo);
  });
});

describe('DELETE /recetas/:id', () => {
  const peticion = { params: { id: '9' }, usuario: { id: 7 } };

  it('responde 400 si el id no es válido', async () => {
    await ejecutar('delete /:id', { ...peticion, params: { id: 'abc' } });

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it.each([
    ['no_existe', 404],
    ['no_propietario', 403],
    ['eliminada', 204],
  ])('responde según el resultado del servicio: %s -> %i', async (resultado, codigo) => {
    simulados.eliminarReceta.mockResolvedValue(resultado);

    await ejecutar('delete /:id', peticion);

    expect(simulados.eliminarReceta).toHaveBeenCalledWith(9, 7);
    expect(res.status).toHaveBeenCalledWith(codigo);
  });
});