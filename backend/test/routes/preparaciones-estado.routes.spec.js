import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  autenticar: vi.fn(),
  pausar: vi.fn(),
  reanudar: vi.fn(),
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
  requerirAutenticacion: simulados.autenticar,
}));

vi.mock('../../src/services/preparaciones.service.js', () => ({
  iniciarPreparacion: vi.fn(),
  obtenerPreparacion: vi.fn(),
  cambiarRaciones: vi.fn(),
  buscarPreparacionPendiente: vi.fn(),
  completarPaso: vi.fn(),
  obtenerImagenPasoPreparacion: vi.fn(),
  listarPreparacionesPendientes: vi.fn(),
  pausarPreparacion: simulados.pausar,
  reanudarPreparacion: simulados.reanudar,
  finalizarPreparacion: simulados.finalizarPreparacion,
  abandonarPreparacion: simulados.abandonarPreparacion,
  eliminarPreparacion: simulados.eliminarPreparacion,
  listarHistorialPreparaciones: simulados.listarHistorialPreparaciones,
}));

await import('../../src/routes/preparaciones.routes.js');

let req;
let res;
let next;

beforeEach(() => {
  vi.resetAllMocks();

  req = {
    usuario: { id: 7 },
    params: { id: '12' },
    body: {},
  };

  res = {
    set: vi.fn().mockReturnThis(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };

  next = vi.fn();

  simulados.autenticar.mockImplementation(
    (_req, _res, continuar) => continuar()
  );
});

async function ejecutar(ruta) {
  const handlers = simulados.rutas.get(`patch ${ruta}`);

  async function continuar(indice) {
    if (!handlers[indice]) return;

    return handlers[indice](req, res, error =>
      error ? next(error) : continuar(indice + 1)
    );
  }

  await continuar(0);
}

describe.each([
  {
    ruta: '/:id/pausar',
    servicio: simulados.pausar,
    estado: 'pausada',
    mensaje: 'Preparación pausada. El progreso se ha guardado.',
  },
  {
    ruta: '/:id/reanudar',
    servicio: simulados.reanudar,
    estado: 'en_curso',
    mensaje: 'Preparación reanudada.',
  },
])('PATCH $ruta', ({ ruta, servicio, estado, mensaje }) => {
  beforeEach(() => {
    servicio.mockResolvedValue({ id: 12, estado });
  });

  it('utiliza el middleware de autenticación', () => {
    expect(
      simulados.rutas.get(`patch ${ruta}`)[0]
    ).toBe(simulados.autenticar);
  });

  it('envía el usuario y el identificador al servicio', async () => {
    await ejecutar(ruta);

    expect(servicio).toHaveBeenCalledExactlyOnceWith(7, 12);

    expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({
      message: mensaje,
      preparacion: { id: 12, estado },
    });

    expect(res.set).toHaveBeenCalledWith(
      'Cache-Control',
      'private, no-store'
    );

    expect(next).not.toHaveBeenCalled();
  });

  it('admite una petición sin cuerpo', async () => {
    req.body = undefined;

    await ejecutar(ruta);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(servicio).toHaveBeenCalledOnce();
  });

  it('no ejecuta el servicio si la autenticación rechaza el acceso', async () => {
    simulados.autenticar.mockImplementation((_req, respuesta) =>
      respuesta.status(401).json({ error: 'No autenticado.' })
    );

    await ejecutar(ruta);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(servicio).not.toHaveBeenCalled();
  });

  it.each(['0', '-1', '1.5', 'abc', '9007199254740992'])(
    'rechaza el identificador %s',
    async id => {
      req.params.id = id;

      await ejecutar(ruta);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(servicio).not.toHaveBeenCalled();
    }
  );

  it.each([
    { body: null },
    { body: [] },
    { body: 'texto' },
    { body: { estado: 'pausada' } },
  ])('rechaza un cuerpo no permitido: $body', async ({ body }) => {
    req.body = body;

    await ejecutar(ruta);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(servicio).not.toHaveBeenCalled();
  });

  it.each([404, 409])('devuelve el error controlado %i', async status => {
    servicio.mockRejectedValue(
      Object.assign(new Error('Operación rechazada.'), { status })
    );

    await ejecutar(ruta);

    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Operación rechazada.',
    });

    expect(next).not.toHaveBeenCalled();
  });

  it('envía los errores inesperados a next', async () => {
    const error = new Error('BD caída');
    servicio.mockRejectedValue(error);

    await ejecutar(ruta);

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
  });
});
