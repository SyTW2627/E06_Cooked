import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  requerirAutenticacion: vi.fn(),
  recetasQueAprovechanDespensa: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => {
    const router = {};
    for (const metodo of ['get', 'post', 'patch', 'put', 'delete']) {
      router[metodo] = (ruta, ...handlers) => {
        simulados.rutas.set(`${metodo} ${ruta}`, handlers);
        return router;
      };
    }
    return router;
  },
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: simulados.requerirAutenticacion,
}));

vi.mock('../../src/services/disponibilidad.service.js', () => ({
  recetasQueAprovechanDespensa: simulados.recetasQueAprovechanDespensa,
}));

await import('../../src/routes/despensa.routes.js');

let req;
let res;
let next;

beforeEach(() => {
  vi.resetAllMocks();
  req = { usuario: { id: '7' }, query: {} };
  res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
  next = vi.fn();
  simulados.recetasQueAprovechanDespensa.mockResolvedValue([]);
});

async function ejecutar() {
  await simulados.rutas.get('get /recetas').at(-1)(req, res, next);
}

describe('GET /api/despensa/recetas', () => {
  it('está protegida con el middleware de autenticación', () => {
    expect(simulados.rutas.get('get /recetas')).toEqual([simulados.requerirAutenticacion, expect.any(Function)]);
  });

  it('sin raciones: el servicio recibe el id del usuario como número y raciones undefined', async () => {
    simulados.recetasQueAprovechanDespensa.mockResolvedValue([{ id: 2 }]);

    await ejecutar();

    expect(simulados.recetasQueAprovechanDespensa).toHaveBeenCalledExactlyOnceWith(7, { raciones: undefined });
    expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ items: [{ id: 2 }] });
  });

  it('con raciones=2: el servicio recibe el número 2', async () => {
    req.query = { raciones: '2' };

    await ejecutar();

    expect(simulados.recetasQueAprovechanDespensa).toHaveBeenCalledExactlyOnceWith(7, { raciones: 2 });
  });

  it.each(['0', '101', '2.5', 'abc', '02', ['1', '2']])('raciones=%j da 400', async (raciones) => {
    req.query = { raciones };

    await ejecutar();

    expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ error: 'raciones debe ser un entero entre 1 y 100.' });
    expect(simulados.recetasQueAprovechanDespensa).not.toHaveBeenCalled();
  });

  it('un error del servicio pasa a next', async () => {
    const error = new Error('BD caída');
    simulados.recetasQueAprovechanDespensa.mockRejectedValue(error);

    await ejecutar();

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
  });
});
