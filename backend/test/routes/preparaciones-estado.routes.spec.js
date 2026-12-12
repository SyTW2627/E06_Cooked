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
  eliminarPreparacion: vi.fn(),
  listarHistorialPreparaciones: vi.fn(),
}));

await import('../../src/routes/preparaciones.routes.js');
const servicios = await import('../../src/services/preparaciones.service.js');

let req;
let res;
let next;

const preparar = () => {
  vi.resetAllMocks();

  req = {
    usuario: { id: 7 },
    params: { id: '12' },
    query: {},
    body: {},
  };

  res = {
    set: vi.fn().mockReturnThis(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
  };

  next = vi.fn();

  simulados.autenticar.mockImplementation(
    (_req, _res, continuar) => continuar()
  );
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

async function ejecutar(ruta, metodo = 'patch') {
  const handlers = simulados.rutas.get(`${metodo} ${ruta}`);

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
  const prepararPrueba = () => {
    servicio.mockResolvedValue({ id: 12, estado });
  };
  beforeEach(prepararPrueba);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
    prepararPrueba();
  }

  it('utiliza el middleware de autenticación, envía el usuario y el identificador al servicio, admite una petición sin cuerpo y no ejecuta el servicio si la autenticación rechaza el acceso', async () => {
    expect(
      simulados.rutas.get(`patch ${ruta}`)[0]
    ).toBe(simulados.autenticar);

    reiniciar();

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

    reiniciar();

    req.body = undefined;

    await ejecutar(ruta);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(servicio).toHaveBeenCalledOnce();

    reiniciar();

    simulados.autenticar.mockImplementation((_req, respuesta) =>
      respuesta.status(401).json({ error: 'No autenticado.' })
    );

    await ejecutar(ruta);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(servicio).not.toHaveBeenCalled();
  });

  it('rechaza el identificador', async () => {
    for (const id of ['0', '-1', '1.5', 'abc', '9007199254740992']) {
      reiniciar();

      req.params.id = id;

      await ejecutar(ruta);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(servicio).not.toHaveBeenCalled();
    }
  });

  it('rechaza un cuerpo no permitido', async () => {
    for (const { body } of [
      { body: null },
      { body: [] },
      { body: 'texto' },
      { body: { estado: 'pausada' } },
    ]) {
      reiniciar();

      req.body = body;

      await ejecutar(ruta);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(servicio).not.toHaveBeenCalled();
    }
  });

  it('devuelve el error controlado', async () => {
    for (const status of [404, 409]) {
      reiniciar();

      servicio.mockRejectedValue(
        Object.assign(new Error('Operación rechazada.'), { status })
      );

      await ejecutar(ruta);

      expect(res.status).toHaveBeenCalledWith(status);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Operación rechazada.',
      });

      expect(next).not.toHaveBeenCalled();
    }
  });

  it('envía los errores inesperados a next', async () => {
    const error = new Error('BD caída');
    servicio.mockRejectedValue(error);

    await ejecutar(ruta);

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('rutas de consulta y edición', () => {
  async function llamar(metodo, ruta, entrada) {
    Object.assign(req, { params: { id: '12' }, query: {}, body: {} }, entrada);
    await ejecutar(ruta, metodo);
  }

  async function comprobarRuta({ metodo, ruta, servicio, valido, invalidos, exito, controlado }) {
    const funcion = servicios[servicio];

    for (const invalido of invalidos) {
      await llamar(metodo, ruta, invalido);
      expect(res.status).toHaveBeenLastCalledWith(400);
    }
    expect(funcion).not.toHaveBeenCalled();

    funcion.mockResolvedValue({ id: 12 });
    await llamar(metodo, ruta, valido);
    expect(res.status).toHaveBeenLastCalledWith(exito);
    expect(funcion.mock.calls[0][0]).toBe(7);

    if (controlado) {
      funcion.mockRejectedValue(Object.assign(new Error('Rechazada.'), { status: controlado }));
      await llamar(metodo, ruta, valido);
      expect(res.json).toHaveBeenLastCalledWith({ error: 'Rechazada.' });
    }

    const fallo = new Error('BD caída');
    funcion.mockRejectedValue(fallo);
    await llamar(metodo, ruta, valido);
    expect(next).toHaveBeenLastCalledWith(fallo);
  }

  it('valida, delega y traduce los errores', async () => {
    for (const fila of [
      {
        metodo: 'post', ruta: '/', servicio: 'iniciarPreparacion', exito: 201, controlado: 409,
        valido: { body: { receta_id: 3, raciones: 2 } },
        invalidos: [{ body: null }, { body: { receta_id: 3, raciones: 2, extra: 1 } }, { body: { receta_id: 0, raciones: 2 } }, { body: { receta_id: 3, raciones: 101 } }],
      },
      { metodo: 'get', ruta: '/:id', servicio: 'obtenerPreparacion', exito: 200, controlado: 404, valido: {}, invalidos: [{ params: { id: 'abc' } }] },
      {
        metodo: 'patch', ruta: '/:id/raciones', servicio: 'cambiarRaciones', exito: 200, controlado: 409,
        valido: { body: { raciones: 4 } }, invalidos: [{ params: { id: '0' } }, { body: [] }, { body: { raciones: 0 } }],
      },
      {
        metodo: 'patch', ruta: '/:id/pasos/:numero/completar', servicio: 'completarPaso', exito: 200, controlado: 404,
        valido: { params: { id: '12', numero: '2' }, body: undefined },
        invalidos: [{ params: { id: 'x', numero: '2' } }, { params: { id: '12', numero: '40000' } }, { params: { id: '12', numero: '2' }, body: { x: 1 } }],
      },
      { metodo: 'delete', ruta: '/:id', servicio: 'eliminarPreparacion', exito: 204, controlado: 409, valido: {}, invalidos: [{ params: { id: '-1' } }] },
    ]) {
      reiniciar();

      await comprobarRuta(fila);
    }
  });

  it('valida, consulta y traduce los errores', async () => {
    for (const fila of [
      {
        metodo: 'get', ruta: '/pendiente/:recetaId', servicio: 'buscarPreparacionPendiente', exito: 200,
        valido: { params: { recetaId: '3' } }, invalidos: [{ params: { recetaId: '0' } }],
      },
      { metodo: 'get', ruta: '/pendientes', servicio: 'listarPreparacionesPendientes', exito: 200, valido: {}, invalidos: [] },
      {
        metodo: 'get', ruta: '/historial', servicio: 'listarHistorialPreparaciones', exito: 200, controlado: 400,
        valido: { query: { pagina: '2' } }, invalidos: [{ query: { pagina: '0' } }, { query: { pagina: '2000000' } }],
      },
      {
        metodo: 'get', ruta: '/:id/pasos/:pasoId/imagen', servicio: 'obtenerImagenPasoPreparacion', exito: 200, controlado: 404,
        valido: { params: { id: '12', pasoId: '3' } }, invalidos: [{ params: { id: '12', pasoId: 'x' } }],
      },
    ]) {
      reiniciar();

      await comprobarRuta(fila);
    }
  });
});
