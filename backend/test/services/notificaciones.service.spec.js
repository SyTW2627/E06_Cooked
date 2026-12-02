import { beforeEach, describe, expect, it, vi } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('../../src/db.js', () => ({ pool: { query } }));

import {
  LIMITE_NOTIFICACIONES,
  contarNoLeidas,
  listarNotificaciones,
  marcarLeidas,
} from '../../src/services/notificaciones.service.js';

beforeEach(() => {
  vi.resetAllMocks();
});

const sqlDe = (llamada) => query.mock.calls[llamada][0];

describe('listarNotificaciones', () => {
  it('devuelve las filas de la consulta para el usuario, con las 20 últimas por defecto', async () => {
    const fila = { tipo: 'resena', id: 3, receta_id: 5, receta_titulo: 'Gazpacho', leida: false };
    query.mockResolvedValue({ rows: [fila] });

    const notificaciones = await listarNotificaciones(7);

    expect(LIMITE_NOTIFICACIONES).toBe(20);
    expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), [7, 20]);
    expect(notificaciones).toEqual([fila]);
  });

  it('respeta el límite indicado', async () => {
    query.mockResolvedValue({ rows: [] });

    await listarNotificaciones(7, 5);

    expect(query).toHaveBeenCalledWith(expect.any(String), [7, 5]);
  });

  it('ordena de la más reciente a la más antigua', async () => {
    query.mockResolvedValue({ rows: [] });

    await listarNotificaciones(7);

    expect(sqlDe(0)).toContain('ORDER BY av.fecha DESC');
  });
});

describe('contarNoLeidas', () => {
  it.each([
    ['devuelve el número de avisos nuevos', [{ total: 4 }], 4],
    ['devuelve 0 si el usuario no existe (la consulta no da filas)', [], 0],
  ])('%s', async (_caso, rows, esperado) => {
    query.mockResolvedValue({ rows });

    expect(await contarNoLeidas(7)).toBe(esperado);
    expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), [7]);
  });
});

describe('listado y contador', () => {
  it('usan exactamente los mismos avisos y la misma referencia de "leído"', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ total: 0 }] });

    await listarNotificaciones(7);
    await contarNoLeidas(7);

    const comun = sqlDe(0).slice(0, sqlDe(0).indexOf(')\n  SELECT') + 1);
    expect(comun.length).toBeGreaterThan(100);
    expect(sqlDe(1).startsWith(comun)).toBe(true);
  });

  it('sin fila en notificaciones_vistas toma como referencia la fecha de alta del usuario', async () => {
    query.mockResolvedValue({ rows: [] });

    await listarNotificaciones(7);

    expect(sqlDe(0)).toContain('COALESCE(v.vistas_en, u.creado_en)');
  });

  it.each([
    ['reseñas solo de mis recetas y nunca las mías', 're.usuario_id <> $1'],
    ['reseñas de recetas con autor (autor_id NULL queda fuera)', 'r.autor_id IS NOT NULL'],
    ['solo solicitudes pendientes que he recibido', "a.estado = 'pendiente'"],
    ['recetas compartidas conmigo', 'rc.receptor_id = $1'],
  ])('filtra %s', async (_caso, fragmento) => {
    query.mockResolvedValue({ rows: [] });

    await listarNotificaciones(7);

    expect(sqlDe(0)).toContain(fragmento);
  });
});

describe('marcarLeidas', () => {
  it('guarda la fecha actual como "vistas hasta" (inserta o actualiza)', async () => {
    query.mockResolvedValue({ rowCount: 1 });

    await marcarLeidas(7);

    expect(query).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('ON CONFLICT (usuario_id)'), [7]);
  });
});
