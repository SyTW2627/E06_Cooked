import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  obtenerRecomendaciones: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => {
    const router = {};

    for (const metodo of ['get', 'post', 'patch', 'put']) {
      router[metodo] = (ruta, ...handlers) => {
        simulados.rutas.set(`${metodo} ${ruta}`, handlers);
        return router;
      };
    }

    return router;
  },
}));

vi.mock('../../src/db.js', () => ({
  pool: { query: vi.fn() },
}));

vi.mock('argon2', () => ({
  default: {
    hash: vi.fn(),
    verify: vi.fn(),
    argon2id: 2,
  },
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: vi.fn(),
}));

vi.mock('../../src/middleware/avatar.middleware.js', () => ({
  recibirAvatar: vi.fn(),
  guardarAvatar: vi.fn(),
}));

vi.mock('../../src/services/estadisticas.service.js', () => ({
  obtenerEstadisticasPerfil: vi.fn(),
}));

vi.mock('../../src/services/resenas.service.js', () => ({
  listarMisResenas: vi.fn(),
}));

vi.mock('../../src/services/perfil.service.js', () => ({
  prepararCambiosPerfil: vi.fn(),
}));

vi.mock('../../src/services/preferencias.service.js', () => ({
  obtenerPreferencias: vi.fn(),
  guardarPreferencias: vi.fn(),
}));

vi.mock('../../src/services/recomendaciones.service.js', () => ({
  obtenerRecomendaciones: simulados.obtenerRecomendaciones,
}));

await import('../../src/routes/usuario.routes.js');

let req;
let res;
let next;

beforeEach(() => {
  vi.resetAllMocks();

  req = { usuario: { id: 7 }, query: {}, body: {} };
  res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  next = vi.fn();

  simulados.obtenerRecomendaciones.mockResolvedValue([]);
});

async function ejecutar(clave) {
  await simulados.rutas.get(clave).at(-1)(req, res, next);
}

describe('GET /api/usuario/me/recomendaciones: filtros nutricionales', () => {
  it.each([
    [{ proteinas_min: '20' }, { proteinasMin: 20 }],
    [{ hidratos_max: '30' }, { hidratosMax: 30 }],
    [{ grasas_max: '15' }, { grasasMax: 15 }],
  ])(
    'traduce %j al filtro del recomendador',
    async (query, filtros) => {
      req.query = query;

      await ejecutar('get /me/recomendaciones');

      expect(simulados.obtenerRecomendaciones)
        .toHaveBeenCalledExactlyOnceWith(7, { filtros, limite: 6 });

      expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
      expect(next).not.toHaveBeenCalled();
    }
  );

  it.each([
    ['proteinas_min', '0'],
    ['proteinas_min', '12.5'],
    ['proteinas_min', 'texto'],
    ['hidratos_max', '0'],
    ['hidratos_max', '12.5'],
    ['hidratos_max', 'texto'],
    ['grasas_max', '0'],
    ['grasas_max', '12.5'],
    ['grasas_max', 'texto'],
  ])(
    'rechaza %s=%j antes de llamar al servicio',
    async (campo, valor) => {
      req.query = { [campo]: valor };

      await ejecutar('get /me/recomendaciones');

      expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
      expect(res.json).toHaveBeenCalledExactlyOnceWith({
        error: `${campo} debe ser un entero positivo válido.`,
      });
      expect(simulados.obtenerRecomendaciones)
        .not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    }
  );

  it('el mensaje de parámetro no permitido nombra los filtros nutricionales', async () => {
    req.query = { azucares_max: '5' };

    await ejecutar('get /me/recomendaciones');

    expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({
      error:
        'Los parámetros permitidos son limite, tiempo_max, kcal_max, categoria, proteinas_min, hidratos_max y grasas_max.',
    });
    expect(simulados.obtenerRecomendaciones)
      .not.toHaveBeenCalled();
  });
});
