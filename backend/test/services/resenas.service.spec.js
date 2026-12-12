import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/db.js', () => ({
  pool: {
    query: vi.fn(),
  },
}));

import { pool } from '../../src/db.js';
import {
  eliminarResena,
  guardarResena,
  listarMisResenas,
  listarResenas,
} from '../../src/services/resenas.service.js';

describe('Listar reseñas propias', () => {
  const preparar = () => {
    vi.resetAllMocks();
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
  }

  it('devuelve las reseñas y calcula el desplazamiento de la página, devuelve una lista vacía si el usuario no tiene reseñas, propaga un error del conteo sin consultar la lista y propaga un error al consultar la lista', async () => {
    {
      const resena = {
        id: 19,
        puntuacion: 4,
        comentario: 'Muy buena receta',
        creado_en: '2026-11-12T20:00:00Z',
        actualizado_en: '2026-11-12T20:00:00Z',
        receta_id: 2,
        receta_titulo: 'Arroz cremoso con setas',
      };

      pool.query
        .mockResolvedValueOnce({ rows: [{ total: 6 }] })
        .mockResolvedValueOnce({ rows: [resena] });

      const resultado = await listarMisResenas(7, 2, 5);

      expect(pool.query).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining('WHERE usuario_id = $1'),
        [7]
      );

      expect(pool.query).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining('WHERE re.usuario_id = $1'),
        [7, 5, 5]
      );

      expect(resultado).toEqual({
        items: [resena],
        total: 6,
        pagina: 2,
        limite: 5,
      });
    }

    reiniciar();

    {
      pool.query
        .mockResolvedValueOnce({ rows: [{ total: 0 }] })
        .mockResolvedValueOnce({ rows: [] });

      const resultado = await listarMisResenas(7, 1, 5);

      expect(resultado).toEqual({
        items: [],
        total: 0,
        pagina: 1,
        limite: 5,
      });

      expect(pool.query).toHaveBeenNthCalledWith(
        2,
        expect.any(String),
        [7, 5, 0]
      );
    }

    reiniciar();

    {
      const error = new Error('Fallo al contar reseñas');
      pool.query.mockRejectedValueOnce(error);

      await expect(listarMisResenas(7, 1, 5))
        .rejects.toBe(error);

      expect(pool.query).toHaveBeenCalledTimes(1);
    }

    reiniciar();

    {
      const error = new Error('Fallo al consultar reseñas');

      pool.query
        .mockResolvedValueOnce({ rows: [{ total: 1 }] })
        .mockRejectedValueOnce(error);

      await expect(listarMisResenas(7, 1, 5))
        .rejects.toBe(error);
    }
  });
});
describe('listarResenas', () => {
  const simular = (total = 0, items = [], reparto = []) =>
    pool.query
      .mockResolvedValueOnce({ rows: [{ total }] })
      .mockResolvedValueOnce({ rows: items })
      .mockResolvedValueOnce({ rows: reparto });

  const prepararPrueba = () => vi.resetAllMocks();
  beforeEach(prepararPrueba);

  function reiniciar() {
    vi.clearAllMocks();
    prepararPrueba();
  }

  it('devuelve la página pedida con la distribución de puntuaciones y ordena por las más recientes si el orden no es válido', async () => {
    simular(12, [{ id: 1 }], [{ puntuacion: 5, cantidad: 3 }, { puntuacion: 1, cantidad: 2 }]);

    const r = await listarResenas(5, 2, 10, 'valoradas');

    expect(pool.query).toHaveBeenNthCalledWith(2, expect.stringContaining('r.puntuacion DESC'), [5, 10, 10]);
    expect(r).toEqual({ items: [{ id: 1 }], total: 12, pagina: 2, limite: 10, distribucion: [2, 0, 0, 0, 3] });

    reiniciar();

    simular();

    await listarResenas(5, 1, 10, 'otro');

    expect(pool.query.mock.calls[1][0]).not.toContain('puntuacion DESC');
  });
});

describe('guardarResena', () => {
  const preparar2 = () => vi.resetAllMocks();
  beforeEach(preparar2);

  function reiniciar() {
    vi.clearAllMocks();
    preparar2();
  }

  it('devuelve el resultado correcto cuando', async () => {
    for (const [_caso, rows, esperado] of [
      ['la receta no existe', [], 'no_existe'],
      ['el usuario es el autor de la receta', [{ autor_id: 7 }], 'propietario'],
    ]) {
      reiniciar();

      pool.query.mockResolvedValueOnce({ rows });

      expect(await guardarResena(5, 7, 4, 'Rica')).toBe(esperado);
      expect(pool.query).toHaveBeenCalledTimes(1);
    }
  });

  it('guarda o actualiza la reseña de otro usuario', async () => {
    const resena = { id: 1, puntuacion: 4 };
    pool.query
      .mockResolvedValueOnce({ rows: [{ autor_id: 8 }] })
      .mockResolvedValueOnce({ rows: [resena] });

    expect(await guardarResena(5, 7, 4, 'Rica')).toEqual(resena);
    expect(pool.query).toHaveBeenNthCalledWith(2, expect.stringContaining('ON CONFLICT'), [7, 5, 4, 'Rica']);
  });
});

describe('eliminarResena', () => {
  const preparar3 = () => vi.resetAllMocks();
  beforeEach(preparar3);

  function reiniciar() {
    vi.clearAllMocks();
    preparar3();
  }

  it('con filas borradas devuelve', async () => {
    for (const [rowCount, esperado] of [
      [1, true],
      [0, false],
    ]) {
      reiniciar();

      pool.query.mockResolvedValueOnce({ rowCount });

      expect(await eliminarResena(5, 7)).toBe(esperado);
    }
  });
});