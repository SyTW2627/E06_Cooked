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

beforeEach(() => {
  vi.resetAllMocks();
  res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
  next = vi.fn();
});

describe('GET /recetas/:id/afinidad', () => {
  it('exige sesión: el primer middleware es requerirAutenticacion (401 sin token)', () => {
    expect(handlers()[0]).toBe(simulados.requerirAutenticacion);
  });

  it('devuelve la afinidad del usuario de la sesión', async () => {
    const afinidad = { estado: 'calculada', afinidad: 72, motivo: 'Popular', personalizada: true };
    simulados.obtenerAfinidad.mockResolvedValue(afinidad);

    await ejecutar(peticion('5'));

    expect(simulados.obtenerAfinidad).toHaveBeenCalledWith(7, 5);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ afinidad });
  });

  it('devuelve el desglose por método en el cuerpo', async () => {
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

    expect(res.json).toHaveBeenCalledWith({ afinidad });
    expect(res.json.mock.calls[0][0].afinidad.desglose.colaborativo).toBeNull();
  });

  it.each(['abc', '0', '-3', '1.5', '99999999999999999999'])('responde 400 con el id %s', async (id) => {
    await ejecutar(peticion(id));

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.obtenerAfinidad).not.toHaveBeenCalled();
  });

  it('responde 404 si la receta no existe', async () => {
    simulados.obtenerAfinidad.mockResolvedValue(null);

    await ejecutar(peticion('5'));

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('pasa los errores del servicio a next', async () => {
    const error = new Error('fallo de la base de datos');
    simulados.obtenerAfinidad.mockRejectedValue(error);

    await ejecutar(peticion('5'));

    expect(next).toHaveBeenCalledWith(error);
  });
});
