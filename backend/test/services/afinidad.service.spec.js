import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  query: vi.fn(),
  preferencias: vi.fn(),
}));

vi.mock('../../src/db.js', () => ({ pool: { query: simulados.query } }));
vi.mock('../../src/services/preferencias.service.js', () => ({
  obtenerPreferencias: simulados.preferencias,
}));

import { obtenerAfinidad } from '../../src/services/afinidad.service.js';

function fila(id, cambios = {}) {
  return {
    id,
    autor_id: 20,
    titulo: `Receta ${id}`,
    tiempo_preparacion_min: 20,
    valoracion_media: 4,
    num_resenas: 3,
    kcal_racion: 350,
    categorias: ['2'],
    ingredientes: ['10'],
    ...cambios,
  };
}

function prepararDatos(recetas, resenas = [], preferencias = {}) {
  simulados.query
    .mockResolvedValueOnce({ rows: recetas })
    .mockResolvedValueOnce({ rows: resenas });
  simulados.preferencias.mockResolvedValue({
    categorias_favoritas: [],
    ingredientes_excluidos: [],
    ...preferencias,
  });
}

describe('obtenerAfinidad', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('devuelve null si la receta no existe', async () => {
    prepararDatos([fila(1)]);

    expect(await obtenerAfinidad(7, 99)).toBeNull();
  });

  it('pide las preferencias del usuario de la sesión', async () => {
    prepararDatos([fila(1)]);

    await obtenerAfinidad(7, 1);

    expect(simulados.preferencias).toHaveBeenCalledWith(7);
  });

  it('una receta del usuario devuelve el estado propia', async () => {
    prepararDatos([fila(1, { autor_id: 7 })]);

    expect(await obtenerAfinidad(7, 1)).toEqual({ estado: 'propia' });
  });

  it('una receta reseñada devuelve su nota', async () => {
    prepararDatos([fila(1)], [{ usuario_id: 7, receta_id: 1, puntuacion: 4 }]);

    expect(await obtenerAfinidad(7, 1)).toEqual({ estado: 'resenada', puntuacion: 4 });
  });

  it('convierte los ids de los arrays a números para aplicar las exclusiones', async () => {
    prepararDatos([fila(1)], [], { ingredientes_excluidos: [10] });

    expect(await obtenerAfinidad(7, 1)).toEqual({ estado: 'excluida' });
  });

  it('sin historial ni favoritas calcula la afinidad pero no es personalizada', async () => {
    prepararDatos([fila(1), fila(2, { valoracion_media: 2 })]);

    expect(await obtenerAfinidad(7, 1)).toMatchObject({ estado: 'calculada', personalizada: false });
  });

  it('incluye el desglose por método: sin historial solo hay popularidad', async () => {
    prepararDatos([fila(1), fila(2, { valoracion_media: 2 })]);

    const { desglose } = await obtenerAfinidad(7, 1);

    expect(desglose).toEqual({
      contenido: null,
      popularidad: { puntuacion: expect.any(Number), peso: 0.3 },
      colaborativo: null,
    });
  });

  it('el desglose usa las reseñas de la base: con una reseña de 5 hay contenido', async () => {
    prepararDatos(
      [fila(1, { ingredientes: ['10', '11'] }), fila(2, { ingredientes: ['10', '12'] }), fila(3, { ingredientes: ['13'] })],
      [{ usuario_id: 7, receta_id: 1, puntuacion: 5 }]
    );

    const { desglose } = await obtenerAfinidad(7, 2);

    expect(desglose.contenido).toEqual({ puntuacion: expect.any(Number), peso: 0.5 });
    expect(desglose.contenido.puntuacion).toBeGreaterThan(0);
  });

  it('con una categoría favorita de la receta es personalizada', async () => {
    prepararDatos([fila(1)], [], { categorias_favoritas: [2] });

    expect(await obtenerAfinidad(7, 1)).toMatchObject({
      estado: 'calculada',
      personalizada: true,
      motivo: 'Coincide con tu categoría favorita',
    });
  });
});
