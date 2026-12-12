import { beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => vi.fn());

vi.mock('../../src/db.js', () => ({
  pool: { query },
}));

import * as biblioteca from '../../src/services/recetas-guardadas.service.js';

describe('Servicio de recetas guardadas', () => {
  beforeEach(() => vi.resetAllMocks());

  async function comprobar(llamada, respuesta, esperado, parametros) {
    query.mockResolvedValueOnce(respuesta);

    await expect(llamada()).resolves.toEqual(esperado);
    expect(query).toHaveBeenLastCalledWith(expect.any(String), parametros);
  }

  it('lista, guarda, cambia de estado y quita recetas de la biblioteca', async () => {
    const fila = { receta_id: 3, estado: 'pendiente' };

    expect(biblioteca.ESTADOS_RECETA).toEqual(['pendiente', 'en_preparacion', 'finalizada']);

    await comprobar(() => biblioteca.listarRecetasGuardadas(7), { rows: [fila] }, [fila], [7]);
    expect(query.mock.calls[0][0]).not.toContain('rg.estado = $2');

    await comprobar(() => biblioteca.listarRecetasGuardadas(7, 'finalizada'), { rows: [] }, [], [7, 'finalizada']);
    expect(query.mock.calls[1][0]).toContain('rg.estado = $2');

    await comprobar(() => biblioteca.guardarReceta(7, 3), { rows: [fila] }, fila, [7, 3]);
    await comprobar(() => biblioteca.guardarReceta(7, 3), { rows: [] }, null, [7, 3]);
    await comprobar(() => biblioteca.cambiarEstadoReceta(7, 3, 'finalizada'), { rows: [fila] }, fila, [7, 3, 'finalizada']);
    await comprobar(() => biblioteca.cambiarEstadoReceta(7, 3, 'finalizada'), { rows: [] }, null, [7, 3, 'finalizada']);
    await comprobar(() => biblioteca.quitarRecetaGuardada(7, 3), { rowCount: 1 }, true, [7, 3]);
    await comprobar(() => biblioteca.quitarRecetaGuardada(7, 3), { rowCount: 0 }, false, [7, 3]);
  });
});
