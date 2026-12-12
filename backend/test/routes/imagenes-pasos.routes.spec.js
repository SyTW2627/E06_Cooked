import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  query: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => {
    const router = {};

    for (const metodo of ['get', 'post', 'delete']) {
      router[metodo] = (ruta, ...handlers) => {
        simulados.rutas.set(metodo, handlers);
      };
    }

    return router;
  },
}));

vi.mock('../../src/db.js', () => ({
  pool: { query: simulados.query },
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: (_req, _res, next) => next(),
}));

vi.mock('../../src/middleware/imagen-receta.middleware.js', () => ({
  recibirImagenReceta: (_req, _res, next) => next(),
  guardarImagenReceta: (req, _res, next) => {
    req.imagenRecetaGuardada = { datos: Buffer.from('webp') };
    next();
  },
}));

await import('../../src/routes/imagenes-pasos.routes.js');

const fallo = new Error('BD caída');
let respuestas;

beforeEach(() => {
  simulados.query.mockReset();
  simulados.query.mockImplementation(async () => {
    const filas = respuestas.shift();
    if (filas instanceof Error) throw filas;
    return { rows: filas };
  });
});

async function ejecutar(metodo, consultas, params = { recetaId: '3', pasoId: '5' }) {
  respuestas = [...consultas];
  const handlers = simulados.rutas.get(metodo);
  const req = { usuario: { id: 7 }, params };
  const res = Object.fromEntries(['status', 'json', 'set', 'send'].map(nombre => [nombre, vi.fn().mockReturnThis()]));
  const next = vi.fn();

  async function continuar(indice) {
    if (!handlers[indice]) return;
    await handlers[indice](req, res, error => (error ? next(error) : continuar(indice + 1)));
  }

  await continuar(0);
  expect(respuestas, `${metodo}: consultas sin usar`).toHaveLength(0);
  return { res, next, status: res.status.mock.calls[0]?.[0] };
}

describe('Rutas de imágenes de pasos', () => {
  it('sirve, sube y elimina la imagen comprobando identificadores, autoría y errores', async () => {
    const imagen = Buffer.from('foto');

    expect((await ejecutar('get', [], { recetaId: '0', pasoId: '5' })).status).toBe(400);
    expect((await ejecutar('get', [[]])).status).toBe(404);
    expect((await ejecutar('get', [fallo])).next).toHaveBeenCalledWith(fallo);

    const servida = await ejecutar('get', [[{ imagen_datos: imagen }]]);
    expect(servida.res.send).toHaveBeenCalledWith(imagen);
    expect(servida.res.set).toHaveBeenCalledWith(expect.objectContaining({ 'Content-Type': 'image/webp' }));
    expect(simulados.query).toHaveBeenLastCalledWith(expect.any(String), [5, 3]);

    expect((await ejecutar('post', [[]])).status).toBe(404);
    expect((await ejecutar('post', [[{ autor_id: 8 }]])).status).toBe(403);
    expect((await ejecutar('post', [fallo])).next).toHaveBeenCalledWith(fallo);
    expect((await ejecutar('post', [[{ autor_id: 7 }], []])).status).toBe(404);
    expect((await ejecutar('post', [[{ autor_id: 7 }], fallo])).next).toHaveBeenCalledWith(fallo);

    const subida = await ejecutar('post', [[{ autor_id: '7' }], [{ id: 5 }]]);
    expect(subida.status).toBe(200);
    expect(subida.res.json).toHaveBeenCalledWith({
      message: 'Imagen del paso actualizada correctamente.',
      paso: { id: 5, imagen_url: '/api/recetas/3/pasos/5/imagen' },
    });
    expect(simulados.query).toHaveBeenLastCalledWith(expect.any(String), [Buffer.from('webp'), 5, 3, 7]);

    expect((await ejecutar('delete', [[{ autor_id: 7 }], [{ id: 5 }]])).status).toBe(204);
    expect(simulados.query).toHaveBeenLastCalledWith(expect.any(String), [5, 3, 7]);
    expect((await ejecutar('delete', [[{ autor_id: 7 }], []])).status).toBe(404);
    expect((await ejecutar('delete', [[{ autor_id: 7 }], fallo])).next).toHaveBeenCalledWith(fallo);
  });
});
