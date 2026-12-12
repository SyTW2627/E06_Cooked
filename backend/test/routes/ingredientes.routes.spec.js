import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  query: vi.fn(),
  requerirAutenticacion: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => ({
    get: (ruta, ...handlers) => simulados.rutas.set(`get ${ruta}`, handlers),
  }),
}));

vi.mock('../../src/db.js', () => ({ pool: { query: simulados.query } }));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: simulados.requerirAutenticacion,
}));

await import('../../src/routes/ingredientes.routes.js');

let res;
let next;

const ejecutar = (query) => simulados.rutas.get('get /').at(-1)({ query }, res, next);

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

describe('GET /ingredientes', () => {
  it('por ids: exige sesión, valida la lista, devuelve los ids como números y pasa los errores a next y por texto: pide entre 2 y 25 caracteres, escapa los comodines y pasa los errores a next', async () => {
    {
      expect(simulados.rutas.get('get /')[0]).toBe(simulados.requerirAutenticacion);

      await ejecutar({ ids: '10,0' });
      await ejecutar({ ids: Array.from({ length: 101 }, (_, i) => i + 1).join(',') });
      expect(res.status).toHaveBeenCalledTimes(2);
      expect(res.json).toHaveBeenCalledWith({ error: 'ids inválidos.' });
      expect(simulados.query).not.toHaveBeenCalled();

      simulados.query.mockResolvedValue({ rows: [{ id: '31', nombre: 'arroz' }, { id: '10', nombre: 'huevo' }] });
      await ejecutar({ ids: '10,31' });
      expect(simulados.query).toHaveBeenCalledWith(expect.stringContaining('ANY($1::bigint[])'), [[10, 31]]);
      expect(res.json).toHaveBeenLastCalledWith([{ id: 31, nombre: 'arroz' }, { id: 10, nombre: 'huevo' }]);

      const error = new Error('BD caída');
      simulados.query.mockRejectedValue(error);
      await ejecutar({ ids: '10' });
      expect(next).toHaveBeenCalledWith(error);
    }

    reiniciar();

    {
      await ejecutar({});
      await ejecutar({ q: ' a ' });
      await ejecutar({ q: 'a'.repeat(26) });
      expect(res.status).toHaveBeenCalledTimes(3);
      expect(res.json).toHaveBeenCalledWith({ error: 'La búsqueda debe tener entre 2 y 25 caracteres.' });
      expect(simulados.query).not.toHaveBeenCalled();

      simulados.query.mockResolvedValue({ rows: [{ id: '50', nombre: 'sal' }] });
      await ejecutar({ q: ' 50%_s ' });
      expect(simulados.query).toHaveBeenCalledWith(expect.stringContaining('ILIKE $1'), ['%50\\%\\_s%']);
      expect(res.json).toHaveBeenLastCalledWith([{ id: 50, nombre: 'sal' }]);

      const error = new Error('BD caída');
      simulados.query.mockRejectedValue(error);
      await ejecutar({ q: 'sal' });
      expect(next).toHaveBeenCalledWith(error);
    }
  });
});
