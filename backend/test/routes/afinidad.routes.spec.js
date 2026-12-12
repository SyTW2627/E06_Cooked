import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  obtenerAfinidad: vi.fn(),
  requerirAutenticacion: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => ({
    get: (ruta, ...handlers) => simulados.rutas.set(`get ${ruta}`, handlers),
  }),
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: simulados.requerirAutenticacion,
}));

vi.mock('../../src/services/afinidad.service.js', () => ({
  obtenerAfinidad: simulados.obtenerAfinidad,
}));

await import('../../src/routes/afinidad.routes.js');

let res;
let next;

const handlers = () => simulados.rutas.get('get /:id/afinidad');
const ejecutar = (req) => handlers().at(-1)(req, res, next);
const peticion = (id) => ({ params: { id }, usuario: { id: 7 } });

const preparar = () => {
  vi.resetAllMocks();
  res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
  next = vi.fn();
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

describe('GET /recetas/:id/afinidad', () => {
  it('exige sesión: el primer middleware es requerirAutenticacion (401 sin token) y devuelve la afinidad del usuario de la sesión con el desglose por método', async () => {
    expect(handlers()[0]).toBe(simulados.requerirAutenticacion);

    reiniciar();

    const afinidad = {
      estado: 'calculada',
      afinidad: 41,
      motivo: 'Se parece a «Gazpacho andaluz», que valoraste con 5',
      personalizada: true,
      desglose: {
        contenido: { puntuacion: 30, peso: 0.5 },
        popularidad: { puntuacion: 72, peso: 0.3 },
        colaborativo: null,
      },
    };
    simulados.obtenerAfinidad.mockResolvedValue(afinidad);

    await ejecutar(peticion('5'));

    expect(simulados.obtenerAfinidad).toHaveBeenCalledWith(7, 5);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ afinidad });
    expect(res.json.mock.calls[0][0].afinidad.desglose.colaborativo).toBeNull();
  });

  it('responde 400 con el id', async () => {
    for (const id of ['abc', '99999999999999999999']) {
      reiniciar();

      await ejecutar(peticion(id));

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados.obtenerAfinidad).not.toHaveBeenCalled();
    }
  });

  it('responde 404 si la receta no existe y pasa los errores del servicio a next', async () => {
    simulados.obtenerAfinidad.mockResolvedValue(null);

    await ejecutar(peticion('5'));

    expect(res.status).toHaveBeenCalledWith(404);

    reiniciar();

    const error = new Error('fallo de la base de datos');
    simulados.obtenerAfinidad.mockRejectedValue(error);

    await ejecutar(peticion('5'));

    expect(next).toHaveBeenCalledWith(error);
  });
});
