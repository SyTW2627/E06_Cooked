import { beforeEach, describe, expect, it, vi } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('../../src/db.js', () => ({ pool: { query } }));

import {
  actualizarIngrediente,
  anadirIngrediente,
  listarDespensa,
  quitarIngrediente,
} from '../../src/services/despensa.service.js';

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

const filaArroz = { ingrediente_id: '20', nombre: 'arroz', cantidad: '250.00', unidad: 'g' };
const arroz = { ingredienteId: 20, nombre: 'arroz', cantidad: 250, unidad: 'g' };

describe('listarDespensa', () => {
  it('devuelve mi despensa con ids y cantidades como números; null se queda en null', async () => {
    query.mockResolvedValue({ rows: [filaArroz, { ingrediente_id: '50', nombre: 'sal', cantidad: null, unidad: null }] });

    const items = await listarDespensa(7);

    expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), [7]);
    expect(items).toEqual([arroz, { ingredienteId: 50, nombre: 'sal', cantidad: null, unidad: null }]);
  });
});

describe('anadirIngrediente', () => {
  it('lo inserta y lo devuelve con su nombre, sin llamar a ninguna API externa', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    query.mockResolvedValue({ rows: [filaArroz] });

    const ingrediente = await anadirIngrediente(7, { ingredienteId: 20, cantidad: 250, unidad: 'g' });

    expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), [7, 20, 250, 'g']);
    expect(ingrediente).toEqual(arroz);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('devuelve null si ya estaba en la despensa (ON CONFLICT no inserta nada)', async () => {
    query.mockResolvedValue({ rows: [] });

    expect(await anadirIngrediente(7, { ingredienteId: 20, cantidad: null, unidad: null })).toBeNull();
  });
});

describe('actualizarIngrediente', () => {
  it.each([
    ['devuelve el ingrediente actualizado', [filaArroz], arroz],
    ['devuelve null si no está en mi despensa', [], null],
  ])('%s', async (_caso, rows, esperado) => {
    query.mockResolvedValue({ rows });

    const ingrediente = await actualizarIngrediente(7, 20, { cantidad: 250, unidad: 'g' });

    expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), [7, 20, 250, 'g']);
    expect(ingrediente).toEqual(esperado);
  });
});

describe('quitarIngrediente', () => {
  it.each([
    ['true si lo ha borrado', 1, true],
    ['false si no estaba', 0, false],
  ])('devuelve %s', async (_caso, rowCount, esperado) => {
    query.mockResolvedValue({ rowCount });

    expect(await quitarIngrediente(7, 20)).toBe(esperado);
    expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), [7, 20]);
  });
});
