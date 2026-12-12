import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  obtenerRecomendacionesReverse: vi.fn(),
  requerirAutenticacion: vi.fn(),
  obtenerEstadisticasReverse: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => ({
    post: (ruta, ...handlers) => {
      simulados.rutas.set(`post ${ruta}`, handlers);
    },
    get: (ruta, ...handlers) => {
      simulados.rutas.set(`get ${ruta}`, handlers);
    },
  }),
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: simulados.requerirAutenticacion,

}));

vi.mock(
  '../../src/services/reverse-recomendaciones.service.js',
  () => ({
    obtenerRecomendacionesReverse:
      simulados.obtenerRecomendacionesReverse,
  })
);

vi.mock(
  '../../src/services/reverse-estadisticas.service.js',
  () => ({
    obtenerEstadisticasReverse:
      simulados.obtenerEstadisticasReverse,
  })
);

await import('../../src/routes/reverse.routes.js');

let res;
let next;

const objetivos = {
  kcal_racion: 500,
  proteinas_racion: 40,
  grasas_racion: 15,
};

const ejecutar = (body) =>
  simulados.rutas.get('post /recomendaciones').at(-1)(
    { usuario: { id: 7 }, body },
    res,
    next
  );

const preparar = () => {
  vi.resetAllMocks();

  res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };

  next = vi.fn();
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

describe('POST /reverse/recomendaciones', () => {

  it('registra la ruta con el middleware de autenticación, devuelve recomendaciones con parámetros válidos y por defecto, rechaza objetivos nutricionales inválidos, rechaza filtros inválidos y rechaza identificadores de categoría inválidos', async () => {
    const handlers = simulados.rutas.get('post /recomendaciones');

    expect(handlers).toHaveLength(2);
    expect(handlers[0]).toBe(simulados.requerirAutenticacion);

    reiniciar();

    {
      const recomendaciones = [
        { recetaId: 1, compatibilidad: 95 },
      ];

      simulados.obtenerRecomendacionesReverse
        .mockResolvedValue(recomendaciones);

      await ejecutar({ objetivos });

      expect(simulados.obtenerRecomendacionesReverse)
        .toHaveBeenLastCalledWith(7, {
          objetivos,
          filtros: {},
          limite: 6,
        });

      const filtros = {
        tiempoMax: 45,
        categoria: 2,
        grasasMax: 20,
      };

      await ejecutar({
        objetivos: {
          ...objetivos,
          azucares_racion: 0,
          hidratos_racion: 45.5,
        },
        filtros,
        limite: 12,
      });

      expect(simulados.obtenerRecomendacionesReverse)
        .toHaveBeenLastCalledWith(7, {
          objetivos: {
            ...objetivos,
            azucares_racion: 0,
            hidratos_racion: 45.5,
          },
          filtros,
          limite: 12,
        });

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ recomendaciones });
    }

    reiniciar();

    {
      const casos = [
        undefined,
        {},
        { objetivos: null },
        { objetivos: [] },
        { objetivos: '500' },
        { objetivos: {} },
        { objetivos: { desconocido: 500 } },
        { objetivos: { kcal_racion: -500 } },
        { objetivos: { kcal_racion: '500' } },
        { objetivos: { kcal_racion: Infinity } },
      ];

      for (const body of casos) {
        res.status.mockClear();

        await ejecutar(body);

        expect(res.status).toHaveBeenCalledWith(400);
      }

      expect(simulados.obtenerRecomendacionesReverse)
        .not.toHaveBeenCalled();
    }

    reiniciar();

    {
      const casos = [
        null,
        [],
        'incorrecto',
        { desconocido: 10 },
        { kcalMax: -100 },
        { grasasMax: '20' },
        { proteinasMin: Infinity },
      ];

      for (const filtros of casos) {
        res.status.mockClear();

        await ejecutar({ objetivos, filtros });

        expect(res.status).toHaveBeenCalledWith(400);
      }

      expect(simulados.obtenerRecomendacionesReverse)
        .not.toHaveBeenCalled();
    }

    reiniciar();

    const categorias = [0, -1, 1.5, 2147483648];

    for (const categoria of categorias) {
      res.status.mockClear();

      await ejecutar({
        objetivos,
        filtros: { categoria },
      });

      expect(res.status).toHaveBeenCalledWith(400);
    }

    expect(simulados.obtenerRecomendacionesReverse)
      .not.toHaveBeenCalled();
  });

  it('rechaza límites inválidos y delega los errores del servicio al middleware de errores', async () => {
    const limites = [0, -1, 51, 2.5, '10', null];

    for (const limite of limites) {
      res.status.mockClear();

      await ejecutar({ objetivos, limite });

      expect(res.status).toHaveBeenCalledWith(400);
    }

    expect(simulados.obtenerRecomendacionesReverse)
      .not.toHaveBeenCalled();

    reiniciar();

    const error = new Error('Error de PostgreSQL');

    simulados.obtenerRecomendacionesReverse
      .mockRejectedValue(error);

    await ejecutar({ objetivos });

    expect(next).toHaveBeenCalledWith(error);
  });

});

describe('GET /reverse/estadisticas', () => {

  const ejecutarEstadisticas = (query = {}) =>
    simulados.rutas.get('get /estadisticas').at(-1)(
      { usuario: { id: 7 }, query },
      res,
      next
    );

  it('registra la ruta autenticada y devuelve estadísticas para los periodos válidos, rechaza periodos inválidos sin consultar el servicio y delega los errores al middleware de errores', async () => {
    const handlers = simulados.rutas.get('get /estadisticas');

    expect(handlers).toHaveLength(2);
    expect(handlers[0]).toBe(simulados.requerirAutenticacion);

    for (const [query, periodo] of [
      [{}, '7'],
      [{ periodo: '7' }, '7'],
      [{ periodo: 'all' }, 'all'],
    ]) {
      const estadisticas = {
        periodo,
        preparaciones_totales: 2,
        preparaciones_analizadas: 2,
        medias: {
          kcal_racion: 428,
          proteinas_racion: 12.15,
          hidratos_racion: 56.7,
          grasas_racion: 17.75,
          azucares_racion: 4.25,
        },
        evolucion: [],
      };

      simulados.obtenerEstadisticasReverse
        .mockResolvedValueOnce(estadisticas);

      res.status.mockClear();
      res.json.mockClear();

      await ejecutarEstadisticas(query);

      expect(simulados.obtenerEstadisticasReverse)
        .toHaveBeenLastCalledWith(7, periodo);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ estadisticas });
    }

    reiniciar();

    for (const periodo of ['30', '', 'incorrecto', 7, ['7', 'all'], {}]) {
      res.status.mockClear();
      res.json.mockClear();

      await ejecutarEstadisticas({ periodo });

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'El periodo debe ser 7 o all.',
      });
    }

    expect(simulados.obtenerEstadisticasReverse)
      .not.toHaveBeenCalled();

    reiniciar();

    {
      const error = new Error('Error de PostgreSQL');

      simulados.obtenerEstadisticasReverse
        .mockRejectedValueOnce(error);

      await ejecutarEstadisticas({ periodo: 'all' });

      expect(next).toHaveBeenCalledWith(error);
    }
  });
});