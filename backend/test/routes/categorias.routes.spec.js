import { describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  query: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => ({
    get: (ruta, ...handlers) => simulados.rutas.set(`get ${ruta}`, handlers.at(-1)),
  }),
}));

vi.mock('../../src/db.js', () => ({ pool: { query: simulados.query } }));

await import('../../src/routes/categorias.routes.js');

describe('GET /categorias', () => {
  it('devuelve las categorías ordenadas por nombre', async () => {
    const filas = [{ id: 1, nombre: 'Pasta' }, { id: 2, nombre: 'Postres' }];
    simulados.query.mockResolvedValue({ rows: filas });
    const res = { json: vi.fn() };

    await simulados.rutas.get('get /')({}, res);

    expect(simulados.query).toHaveBeenCalledWith(expect.stringContaining('ORDER BY nombre'));
    expect(res.json).toHaveBeenCalledWith(filas);
  });
});
