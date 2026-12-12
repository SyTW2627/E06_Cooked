import { beforeEach, describe, expect, it, vi } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('../../src/db.js', () => ({ pool: { query } }));

import {
  LIMITE_NOTIFICACIONES,
  contarNoLeidas,
  listarNotificaciones,
  marcarLeidas,
} from '../../src/services/notificaciones.service.js';

const preparar = () => {
  vi.resetAllMocks();
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

const sqlDe = (llamada) => query.mock.calls[llamada][0];

describe('listarNotificaciones', () => {
  it('devuelve las filas de la consulta para el usuario, las 20 últimas por defecto y de la más reciente a la más antigua y respeta el límite indicado', async () => {
    const fila = { tipo: 'resena', id: 3, receta_id: 5, receta_titulo: 'Gazpacho', leida: false };
    query.mockResolvedValue({ rows: [fila] });

    const notificaciones = await listarNotificaciones(7);

    expect(LIMITE_NOTIFICACIONES).toBe(20);
    expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), [7, 20]);
    expect(notificaciones).toEqual([fila]);
    expect(sqlDe(0)).toContain('ORDER BY av.fecha DESC');

    reiniciar();

    query.mockResolvedValue({ rows: [] });

    await listarNotificaciones(7, 5);

    expect(query).toHaveBeenCalledWith(expect.any(String), [7, 5]);
  });
});

describe('contarNoLeidas', () => {
  it('', async () => {
    for (const [_caso, rows, esperado] of [
      ['devuelve el número de avisos nuevos', [{ total: 4 }], 4],
      ['devuelve 0 si el usuario no existe (la consulta no da filas)', [], 0],
    ]) {
      reiniciar();

      query.mockResolvedValue({ rows });

      expect(await contarNoLeidas(7)).toBe(esperado);
      expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), [7]);
    }
  });
});

describe('listado y contador', () => {
  it('usan exactamente los mismos avisos y la misma referencia de "leído" y sin fila en notificaciones_vistas usa la fecha de alta y aplica los filtros de cada tipo de aviso', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ total: 0 }] });

    await listarNotificaciones(7);
    await contarNoLeidas(7);

    const comun = sqlDe(0).slice(0, sqlDe(0).indexOf(')\n  SELECT') + 1);
    expect(comun.length).toBeGreaterThan(100);
    expect(sqlDe(1).startsWith(comun)).toBe(true);

    reiniciar();

    query.mockResolvedValue({ rows: [] });

    await listarNotificaciones(7);

    expect(sqlDe(0)).toContain('COALESCE(v.vistas_en, u.creado_en)');
    expect(sqlDe(0)).toContain('re.usuario_id <> $1');
    expect(sqlDe(0)).toContain('r.autor_id IS NOT NULL');
    expect(sqlDe(0)).toContain("a.estado = 'pendiente'");
    expect(sqlDe(0)).toContain('rc.receptor_id = $1');
  });
});

describe('marcarLeidas', () => {
  it('guarda la fecha actual como "vistas hasta" (inserta o actualiza)', async () => {
    query.mockResolvedValue({ rowCount: 1 });

    await marcarLeidas(7);

    expect(query).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('ON CONFLICT (usuario_id)'), [7]);
  });
});
