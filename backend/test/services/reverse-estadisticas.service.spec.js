import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pool } from '../../src/db.js';
import {
  obtenerEstadisticasReverse,
} from '../../src/services/reverse-estadisticas.service.js';

vi.mock('../../src/db.js', () => ({
  pool: {
    query: vi.fn(),
  },
}));

describe('obtenerEstadisticasReverse', () => {

  const medias = {
    kcal_racion: 428,
    proteinas_racion: 12.15,
    hidratos_racion: 56.7,
    grasas_racion: 17.75,
    azucares_racion: 4.25,
  };

  const preparar = () => {
    vi.resetAllMocks();
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
  }

  it('devuelve las estadísticas para ambos periodos y utiliza 7 por defecto, gestiona historiales vacíos o sin información nutricional completa y propaga los errores de PostgreSQL', async () => {
    for (const [periodo, esperado, fecha] of [
      [undefined, '7', '2026-12-07'],
      ['7', '7', '2026-12-07'],
      ['all', 'all', '2026-12-01'],
    ]) {
      const datos = {
        preparaciones_totales: 2,
        preparaciones_analizadas: 2,
        medias,
        evolucion: [
          {
            fecha,
            preparaciones: 2,
            ...medias,
          },
        ],
      };

      pool.query.mockResolvedValueOnce({
        rows: [datos],
      });

      const resultado = await obtenerEstadisticasReverse(
        1,
        periodo
      );

      expect(resultado).toEqual({
        periodo: esperado,
        ...datos,
      });

      expect(pool.query).toHaveBeenLastCalledWith(
        expect.any(String),
        [1, esperado]
      );
    }

    reiniciar();

    for (const total of [0, 3]) {
      const datos = {
        preparaciones_totales: total,
        preparaciones_analizadas: 0,
        medias: {
          kcal_racion: null,
          proteinas_racion: null,
          hidratos_racion: null,
          grasas_racion: null,
          azucares_racion: null,
        },
        evolucion: [],
      };

      pool.query.mockResolvedValueOnce({
        rows: [datos],
      });

      const resultado = await obtenerEstadisticasReverse(
        1,
        '7'
      );

      expect(resultado).toEqual({
        periodo: '7',
        ...datos,
      });
    }

    reiniciar();

    const error = new Error('Error de base de datos');

    pool.query.mockRejectedValueOnce(error);

    await expect(
      obtenerEstadisticasReverse(1, '7')
    ).rejects.toThrow('Error de base de datos');
  });
});