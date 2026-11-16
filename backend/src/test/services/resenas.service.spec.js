import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../db.js', () => ({
  pool: {
    query: vi.fn(),
  },
}));

import { pool } from '../../db.js';
import { listarMisResenas } from '../../services/resenas.service.js';

describe('Listar reseñas propias', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('devuelve las reseñas y calcula el desplazamiento de la página', async () => {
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
  });

  it('devuelve una lista vacía si el usuario no tiene reseñas', async () => {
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
  });

  it('propaga un error del conteo sin consultar la lista', async () => {
    const error = new Error('Fallo al contar reseñas');
    pool.query.mockRejectedValueOnce(error);

    await expect(listarMisResenas(7, 1, 5))
      .rejects.toBe(error);

    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  it('propaga un error al consultar la lista', async () => {
    const error = new Error('Fallo al consultar reseñas');

    pool.query
      .mockResolvedValueOnce({ rows: [{ total: 1 }] })
      .mockRejectedValueOnce(error);

    await expect(listarMisResenas(7, 1, 5))
      .rejects.toBe(error);
  });
});