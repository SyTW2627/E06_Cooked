import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  requerirAutenticacion: vi.fn(),
  obtenerTemporizador: vi.fn(),
  iniciarTemporizador: vi.fn(),
  pausarTemporizador: vi.fn(),
  ampliarTemporizador: vi.fn(),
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

vi.mock('../../src/services/temporizadores.service.js', () => ({
  obtenerTemporizador: simulados.obtenerTemporizador,
  iniciarTemporizador: simulados.iniciarTemporizador,
  pausarTemporizador: simulados.pausarTemporizador,
  ampliarTemporizador: simulados.ampliarTemporizador,
}));

await import('../../src/routes/temporizadores.routes.js');

const BASE = '/:id/pasos/:pasoId/temporizador';

const CASOS = [
  ['get', BASE, 'obtenerTemporizador'],
  ['patch', `${BASE}/iniciar`, 'iniciarTemporizador'],
  ['patch', `${BASE}/pausar`, 'pausarTemporizador'],
  ['patch', `${BASE}/ampliar`, 'ampliarTemporizador'],
];

let req;
let res;
let next;
let respuesta;

beforeEach(() => {
  vi.resetAllMocks();

  req = {
    usuario: { id: 7 },
    params: {
      id: '12',
      pasoId: '54',
    },
    body: {},
  };

  res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
  };

  next = vi.fn();

  respuesta = {
    temporizador: {
      paso_id: 54,
      duracion_segundos: 300,
      restantes_segundos: 300,
      estado: 'listo',
      termina_en: null,
    },
    servidor_ahora: '2030-01-01T12:00:00.000Z',
  };

  simulados.requerirAutenticacion.mockImplementation(
    (_req, _res, continuar) => continuar()
  );

  for (const nombre of [
    'obtenerTemporizador',
    'iniciarTemporizador',
    'pausarTemporizador',
    'ampliarTemporizador',
  ]) {
    simulados[nombre].mockResolvedValue(respuesta);
  }
});

// Ejecuta la cadena de middleware, no solo el último handler.
async function ejecutar(metodo, ruta) {
  const handlers = simulados.rutas.get(`${metodo} ${ruta}`);

  async function continuar(indice) {
    const handler = handlers[indice];

    if (!handler) {
      return;
    }

    return handler(req, res, error => {
      if (error) {
        return next(error);
      }

      return continuar(indice + 1);
    });
  }

  await continuar(0);
}

describe.each(CASOS)('%s %s', (metodo, ruta, servicio) => {
  beforeEach(() => {
    if (servicio === 'ampliarTemporizador') {
      req.body = { minutos: 2 };
    }
  });

  it('está protegida con autenticación', () => {
    const handlers = simulados.rutas.get(`${metodo} ${ruta}`);

    expect(handlers[0]).toBe(simulados.requerirAutenticacion);
  });

  it('llama al servicio y devuelve su respuesta', async () => {
    await ejecutar(metodo, ruta);

    expect(simulados[servicio]).toHaveBeenCalledExactlyOnceWith(
      7,
      12,
      54,
      servicio === 'ampliarTemporizador' ? 2 : undefined
    );

    expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
    expect(res.json).toHaveBeenCalledExactlyOnceWith(respuesta);

    expect(res.set).toHaveBeenCalledWith(
      'Cache-Control',
      'private, no-store'
    );

    expect(next).not.toHaveBeenCalled();
  });

  it('no ejecuta el servicio si la autenticación detiene la petición', async () => {
    simulados.requerirAutenticacion.mockImplementation(
      (_req, respuestaHttp) =>
        respuestaHttp.status(401).json({
          error: 'No autenticado.',
        })
    );

    await ejecutar(metodo, ruta);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(simulados[servicio]).not.toHaveBeenCalled();
  });

  it.each([
    ['id', '0'],
    ['id', 'abc'],
    ['id', '9007199254740992'],
    ['pasoId', '-1'],
    ['pasoId', '1.5'],
    ['pasoId', '01'],
  ])(
    'rechaza %s=%s antes de llamar al servicio',
    async (campo, valor) => {
      req.params[campo] = valor;

      await ejecutar(metodo, ruta);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados[servicio]).not.toHaveBeenCalled();
    }
  );

  it.each([400, 404, 409])(
    'devuelve el error controlado %i',
    async status => {
      const error = Object.assign(
        new Error('Operación rechazada.'),
        { status }
      );

      simulados[servicio].mockRejectedValue(error);

      await ejecutar(metodo, ruta);

      expect(res.status).toHaveBeenCalledWith(status);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Operación rechazada.',
      });

      expect(next).not.toHaveBeenCalled();
    }
  );

  it('envía los errores inesperados a next', async () => {
    const error = new Error('BD caída');

    simulados[servicio].mockRejectedValue(error);

    await ejecutar(metodo, ruta);

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('cuerpo de iniciar y pausar', () => {
  it.each([
    [`${BASE}/iniciar`, 'iniciarTemporizador'],
    [`${BASE}/pausar`, 'pausarTemporizador'],
  ])(
    '%s admite una petición sin cuerpo',
    async (ruta, servicio) => {
      req.body = undefined;

      await ejecutar('patch', ruta);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(simulados[servicio]).toHaveBeenCalledOnce();
    }
  );

  it.each([
    null,
    [],
    'texto',
    { minutos: 2 },
  ])('rechaza campos o cuerpos no válidos: %j', async body => {
    req.body = body;

    await ejecutar('patch', `${BASE}/iniciar`);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.iniciarTemporizador).not.toHaveBeenCalled();
  });

  it('pausar también rechaza campos adicionales', async () => {
    req.body = { estado: 'pausado' };

    await ejecutar('patch', `${BASE}/pausar`);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.pausarTemporizador).not.toHaveBeenCalled();
  });
});

describe('cuerpo de ampliar', () => {
  it.each([
    undefined,
    null,
    [],
    {},
    { minutos: 0 },
    { minutos: -1 },
    { minutos: 1.5 },
    { minutos: 1441 },
    { minutos: '2' },
    { minutos: 2, estado: 'en_marcha' },
  ])('rechaza una ampliación no válida: %j', async body => {
    req.body = body;

    await ejecutar('patch', `${BASE}/ampliar`);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.ampliarTemporizador).not.toHaveBeenCalled();
  });
});