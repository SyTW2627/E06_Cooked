import { beforeEach, describe, expect, it, vi } from 'vitest';

const { query, connect } = vi.hoisted(() => ({ query: vi.fn(), connect: vi.fn() }));
vi.mock('../../src/db.js', () => ({ pool: { query, connect } }));

import {
  actualizarIngrediente,
  anadirALaCompra,
  anadirIngrediente,
  listarDespensa,
  quitarIngrediente,
} from '../../src/services/despensa.service.js';

const preparar = () => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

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
  it('lo inserta y lo devuelve con su nombre, sin llamar a ninguna API externa y devuelve null si ya estaba en la despensa (ON CONFLICT no inserta nada)', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    query.mockResolvedValue({ rows: [filaArroz] });

    const ingrediente = await anadirIngrediente(7, { ingredienteId: 20, cantidad: 250, unidad: 'g' });

    expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), [7, 20, 250, 'g']);
    expect(ingrediente).toEqual(arroz);
    expect(fetch).not.toHaveBeenCalled();

    reiniciar();

    query.mockResolvedValue({ rows: [] });

    expect(await anadirIngrediente(7, { ingredienteId: 20, cantidad: null, unidad: null })).toBeNull();
  });
});

describe('actualizarIngrediente', () => {
  it('', async () => {
    for (const [_caso, rows, esperado] of [
      ['devuelve el ingrediente actualizado', [filaArroz], arroz],
      ['devuelve null si no está en mi despensa', [], null],
    ]) {
      reiniciar();

      query.mockResolvedValue({ rows });

      const ingrediente = await actualizarIngrediente(7, 20, { cantidad: 250, unidad: 'g' });

      expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), [7, 20, 250, 'g']);
      expect(ingrediente).toEqual(esperado);
    }
  });
});

describe('quitarIngrediente', () => {
  it('devuelve', async () => {
    for (const [_caso, rowCount, esperado] of [
      ['true si lo ha borrado', 1, true],
      ['false si no estaba', 0, false],
    ]) {
      reiniciar();

      query.mockResolvedValue({ rowCount });

      expect(await quitarIngrediente(7, 20)).toBe(esperado);
      expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), [7, 20]);
    }
  });
});

describe('anadirALaCompra', () => {
  const cliente = { query: vi.fn(), release: vi.fn() };
  const faltan = [
    { ingredienteId: 20, nombre: 'arroz', cantidad: 200, unidad: 'g' },
    { ingredienteId: 30, nombre: 'setas', cantidad: 1.5, unidad: 'ud' },
  ];

  const prepararPrueba = () => {
    connect.mockResolvedValue(cliente);
    cliente.query.mockImplementation(async (sql) =>
      sql.includes('SELECT id') ? { rows: [{ id: 9 }] } : { rows: [] }
    );
  };
  beforeEach(prepararPrueba);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
    prepararPrueba();
  }

  const consultas = () => cliente.query.mock.calls.map(([sql]) => sql.replace(/\s+/g, ' ').trim());

  it('sin nada que falte no toca la base de datos y devuelve 0, en una transacción crea el menú si no existe y añade cada línea, sumando y desmarcando si ya estaba; devuelve cuántas y si algo falla, hace ROLLBACK, libera la conexión y lanza el error', async () => {
    expect(await anadirALaCompra(7, '2026-11-30', [])).toBe(0);
    expect(connect).not.toHaveBeenCalled();

    reiniciar();

    const anadidos = await anadirALaCompra(7, '2026-11-30', faltan);

    expect(anadidos).toBe(2);
    expect(consultas()[0]).toBe('BEGIN');
    expect(consultas()[1]).toMatch(/INSERT INTO public\.menu .* ON CONFLICT \(usuario_id, fecha_inicio\) DO NOTHING/);
    expect(cliente.query.mock.calls[1][1]).toEqual([7, '2026-11-30']);
    expect(cliente.query.mock.calls[2][1]).toEqual([7, '2026-11-30']);
    expect(cliente.query.mock.calls[3][1]).toEqual([9, 20, 200, 'g']);
    expect(cliente.query.mock.calls[4][1]).toEqual([9, 30, 1.5, 'ud']);
    expect(consultas().at(-1)).toBe('COMMIT');
    expect(cliente.release).toHaveBeenCalledOnce();
    expect(consultas()[3]).toMatch(
      /ON CONFLICT \(menu_id, ingrediente_id, unidad\) DO UPDATE SET cantidad = lista_compra\.cantidad \+ EXCLUDED\.cantidad, comprado = FALSE/
    );

    reiniciar();

    const error = new Error('BD caída');
    cliente.query.mockImplementation(async (sql) => {
      if (sql.includes('lista_compra')) throw error;
      return { rows: [{ id: 9 }] };
    });

    await expect(anadirALaCompra(7, '2026-11-30', faltan)).rejects.toBe(error);
    expect(consultas().at(-1)).toBe('ROLLBACK');
    expect(consultas()).not.toContain('COMMIT');
    expect(cliente.release).toHaveBeenCalledOnce();
  });
});
