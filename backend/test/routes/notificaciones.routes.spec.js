import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  middlewares: [],
  listarNotificaciones: vi.fn(),
  contarNoLeidas: vi.fn(),
  marcarLeidas: vi.fn(),
  requerirAutenticacion: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => {
    const router = { use: (middleware) => simulados.middlewares.push(middleware) };
    for (const metodo of ['get', 'post']) {
      router[metodo] = (ruta, ...handlers) => {
        simulados.rutas.set(`${metodo} ${ruta}`, handlers.at(-1));
      };
    }
    return router;
  },
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: simulados.requerirAutenticacion,
}));

vi.mock('../../src/services/notificaciones.service.js', () => ({
  listarNotificaciones: simulados.listarNotificaciones,
  contarNoLeidas: simulados.contarNoLeidas,
  marcarLeidas: simulados.marcarLeidas,
}));

await import('../../src/routes/notificaciones.routes.js');

let res;
let next;
const req = { usuario: { id: 7 } };

const ejecutar = (clave) => simulados.rutas.get(clave)(req, res, next);

const preparar = () => {
  vi.resetAllMocks();
  next = vi.fn();
  res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
  };
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

it('todas las rutas exigen sesión', () => {
  expect(simulados.middlewares).toEqual([simulados.requerirAutenticacion]);
});

describe('GET /', () => {
  it('devuelve las notificaciones del usuario de la sesión', async () => {
    const lista = [{ tipo: 'solicitud', id: 1 }];
    simulados.listarNotificaciones.mockResolvedValue(lista);

    await ejecutar('get /');

    expect(simulados.listarNotificaciones).toHaveBeenCalledWith(7);
    expect(res.json).toHaveBeenCalledWith({ notificaciones: lista });
  });
});

describe('GET /no-leidas', () => {
  it('devuelve el total de no leídas', async () => {
    simulados.contarNoLeidas.mockResolvedValue(3);

    await ejecutar('get /no-leidas');

    expect(simulados.contarNoLeidas).toHaveBeenCalledWith(7);
    expect(res.json).toHaveBeenCalledWith({ total: 3 });
  });
});

describe('POST /leidas', () => {
  it('marca todo como leído y responde 204', async () => {
    simulados.marcarLeidas.mockResolvedValue();

    await ejecutar('post /leidas');

    expect(simulados.marcarLeidas).toHaveBeenCalledWith(7);
    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.send).toHaveBeenCalled();
  });
});

describe('errores de la base de datos', () => {
  it('pasa el error al manejador general', async () => {
    for (const [clave, funcion] of [
      ['get /', 'listarNotificaciones'],
      ['get /no-leidas', 'contarNoLeidas'],
      ['post /leidas', 'marcarLeidas'],
    ]) {
      reiniciar();

      const error = new Error('BD caída');
      simulados[funcion].mockRejectedValue(error);

      await ejecutar(clave);

      expect(next).toHaveBeenCalledWith(error);
      expect(res.json).not.toHaveBeenCalled();
    }
  });
});
