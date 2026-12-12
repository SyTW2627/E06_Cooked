import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/db.js', () => ({
  pool: {
    query: vi.fn(),
  },
}));

import { pool } from '../../src/db.js';
import { obtenerEstadisticasPerfil } from '../../src/services/estadisticas.service.js';

describe('Estadísticas del perfil', () => {
  const preparar = () => {
    vi.resetAllMocks();
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
  }

  it('consulta las estadísticas para el usuario indicado, conserva los contadores con valor cero y propaga un fallo de la base de datos', async () => {
    const estadisticas = {
      recetas_publicadas: 2,
      amigos: 3,
      resenas_publicadas: 4,
    };

    pool.query.mockResolvedValue({
      rows: [estadisticas],
    });

    const resultado = await obtenerEstadisticasPerfil(7);

    expect(pool.query).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      [7]
    );
    expect(resultado).toEqual(estadisticas);

    reiniciar();

    pool.query.mockResolvedValue({
      rows: [{
        recetas_publicadas: 0,
        amigos: 0,
        resenas_publicadas: 0,
      }],
    });

    expect(await obtenerEstadisticasPerfil(7)).toEqual({
      recetas_publicadas: 0,
      amigos: 0,
      resenas_publicadas: 0,
    });

    reiniciar();

    const error = new Error('Base de datos no disponible');
    pool.query.mockRejectedValue(error);

    await expect(obtenerEstadisticasPerfil(7))
      .rejects.toBe(error);
  });
});