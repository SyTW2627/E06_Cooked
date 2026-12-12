import { beforeEach, describe, expect, it, vi } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('../../src/db.js', () => ({ pool: { query } }));

import {
  calcularDisponibilidad,
  cargarDespensa,
  cargarRecetas,
  disponibilidadReceta,
  ordenarPorDisponibilidad,
  recetasQueAprovechanDespensa,
} from '../../src/services/disponibilidad.service.js';

const preparar = () => {
  vi.resetAllMocks();
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

describe('disponibilidadReceta', () => {
  it('tiene todo aunque las unidades sean distintas (kg en la receta, g en la despensa), si el ingrediente no está en la despensa, falta la cantidad entera y si la cantidad no llega, falta la diferencia y el ingrediente sigue en "tiene"', () => {
    {
      const receta = { id: 1, raciones: 2, ingredientes: [{ ingredienteId: 20, nombre: 'arroz', cantidad: 0.2, unidad: 'kg' }] };
      const despensa = new Map([[20, { cantidad: 500, unidad: 'g' }]]);

      expect(disponibilidadReceta({ receta, despensa })).toEqual({
        recetaId: 1, tieneTodo: true, tiene: [20], faltan: [], cobertura: 1,
      });
    }

    reiniciar();

    {
      const receta = { id: 1, raciones: 2, ingredientes: [{ ingredienteId: 30, nombre: 'setas', cantidad: 200, unidad: 'g' }] };

      expect(disponibilidadReceta({ receta, despensa: new Map() })).toEqual({
        recetaId: 1, tieneTodo: false, tiene: [], faltan: [{ ingredienteId: 30, nombre: 'setas', cantidad: 200, unidad: 'g' }], cobertura: 0,
      });
    }

    reiniciar();

    {
      const receta = { id: 1, raciones: 2, ingredientes: [{ ingredienteId: 20, nombre: 'arroz', cantidad: 500, unidad: 'g' }] };
      const despensa = new Map([[20, { cantidad: 300, unidad: 'g' }]]);

      const resultado = disponibilidadReceta({ receta, despensa });

      expect(resultado.tiene).toEqual([20]);
      expect(resultado.faltan).toEqual([{ ingredienteId: 20, nombre: 'arroz', cantidad: 200, unidad: 'g' }]);
    }
  });

  it('un ingrediente "al gusto" que no está en la despensa no falta ni baja la cobertura y "tengo sal" sin cantidad y unidades no comparables cuentan como disponibles', () => {
    {
      const receta = { id: 1, raciones: 2, ingredientes: [{ ingredienteId: 50, nombre: 'sal', cantidad: null, unidad: null }] };

      expect(disponibilidadReceta({ receta, despensa: new Map() })).toEqual({
        recetaId: 1, tieneTodo: true, tiene: [], faltan: [], cobertura: 1,
      });
    }

    reiniciar();

    {
      const receta = {
        id: 1, raciones: 2, ingredientes: [
          { ingredienteId: 50, nombre: 'sal', cantidad: 5, unidad: 'g' },
          { ingredienteId: 60, nombre: 'cebolla', cantidad: 1, unidad: 'ud' },
        ],
      };
      const despensa = new Map([[50, { cantidad: null, unidad: null }], [60, { cantidad: 300, unidad: 'g' }]]);

      expect(disponibilidadReceta({ receta, despensa }).tieneTodo).toBe(true);
    }
  });

  it('escala las cantidades: con 250 g en la despensa', () => {
    for (const [_caso, raciones, faltan] of [
      ['2 raciones de una receta para 4 (200 g)', 2, []],
      ['8 raciones de una receta para 4 (800 g)', 8, [{ ingredienteId: 20, nombre: 'arroz', cantidad: 550, unidad: 'g' }]],
    ]) {
      reiniciar();

      const receta = { id: 1, raciones: 4, ingredientes: [{ ingredienteId: 20, nombre: 'arroz', cantidad: 400, unidad: 'g' }] };
      const despensa = new Map([[20, { cantidad: 250, unidad: 'g' }]]);

      expect(disponibilidadReceta({ receta, despensa, raciones }).faltan).toEqual(faltan);
    }
  });

  it('', () => {
    for (const [_caso, racionesReceta, raciones] of [
      ['sin raciones pedidas, usa las de la receta', 4, undefined],
      ['receta con raciones null, usa factor 1', null, 8],
    ]) {
      reiniciar();

      const receta = { id: 1, raciones: racionesReceta, ingredientes: [{ ingredienteId: 20, nombre: 'arroz', cantidad: 400, unidad: 'g' }] };

      expect(disponibilidadReceta({ receta, despensa: new Map(), raciones }).faltan).toEqual([
        { ingredienteId: 20, nombre: 'arroz', cantidad: 400, unidad: 'g' },
      ]);
    }
  });

  it('receta sin ingredientes: tiene todo y cobertura 1 y cobertura = (total − faltan) / total', () => {
    {
      const receta = { id: 1, raciones: 2, ingredientes: [] };

      expect(disponibilidadReceta({ receta, despensa: new Map() })).toEqual({
        recetaId: 1, tieneTodo: true, tiene: [], faltan: [], cobertura: 1,
      });
    }

    reiniciar();

    {
      const receta = {
        id: 1, raciones: 2, ingredientes: [
          { ingredienteId: 10, nombre: 'huevo', cantidad: 2, unidad: 'ud' },
          { ingredienteId: 20, nombre: 'arroz', cantidad: 100, unidad: 'g' },
          { ingredienteId: 30, nombre: 'setas', cantidad: 100, unidad: 'g' },
        ],
      };
      const despensa = new Map([[10, { cantidad: 6, unidad: 'ud' }], [20, { cantidad: 1, unidad: 'kg' }]]);

      const resultado = disponibilidadReceta({ receta, despensa });

      expect(resultado.tiene).toEqual([10, 20]);
      expect(resultado.cobertura).toBeCloseTo(2 / 3);
    }
  });
});

describe('ordenarPorDisponibilidad', () => {
  it('primero tiene todo, luego menos faltan, luego más cobertura y por último id; sin modificar la lista', () => {
    const lista = [
      { recetaId: 4, tieneTodo: false, faltan: [{}], cobertura: 0.5 },
      { recetaId: 2, tieneTodo: true, faltan: [], cobertura: 1 },
      { recetaId: 5, tieneTodo: false, faltan: [{}], cobertura: 0.8 },
      { recetaId: 1, tieneTodo: false, faltan: [{}, {}], cobertura: 0.9 },
      { recetaId: 3, tieneTodo: false, faltan: [{}], cobertura: 0.8 },
    ];

    expect(ordenarPorDisponibilidad(lista).map(r => r.recetaId)).toEqual([2, 3, 5, 4, 1]);
    expect(lista.map(r => r.recetaId)).toEqual([4, 2, 5, 1, 3]);
  });
});

describe('cargarDespensa', () => {
  it('convierte ids y cantidades de pg (texto) a números; null se queda en null', async () => {
    query.mockResolvedValueOnce({
      rows: [
        { ingrediente_id: '20', cantidad: '250.00', unidad: 'g' },
        { ingrediente_id: '50', cantidad: null, unidad: null },
      ],
    });

    const despensa = await cargarDespensa(7);

    expect(query).toHaveBeenCalledWith(expect.any(String), [7]);
    expect(despensa).toEqual(new Map([[20, { cantidad: 250, unidad: 'g' }], [50, { cantidad: null, unidad: null }]]));
  });
});

describe('cargarRecetas', () => {
  it('', async () => {
    for (const [_caso, recetaIds, parametros] of [
      ['con una lista de ids, la pasa como parámetro', [3, 5], [[3, 5]]],
      ['sin lista, carga todo el catálogo sin parámetros', undefined, []],
    ]) {
      reiniciar();

      query.mockResolvedValue({ rows: [] });

      await cargarRecetas(recetaIds);

      expect(query).toHaveBeenCalledTimes(2);
      expect(query).toHaveBeenNthCalledWith(1, expect.any(String), parametros);
      expect(query).toHaveBeenNthCalledWith(2, expect.any(String), parametros);
    }
  });
});

describe('calcularDisponibilidad', () => {
  it('una cantidad "2.00" de pg con la despensa vacía aparece como faltante', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: '3', titulo: 'Tortilla', imagen_url: null, tiempo_preparacion_min: 15, dificultad: 'facil', valoracion_media: '0.00', num_resenas: 0, kcal_racion: null, raciones: 2 }] })
      .mockResolvedValueOnce({ rows: [{ receta_id: '3', ingrediente_id: '10', nombre: 'huevo', cantidad: '2.00', unidad: 'ud' }] })
      .mockResolvedValueOnce({ rows: [] });

    const resultado = await calcularDisponibilidad(7, { recetaIds: [3] });

    expect(resultado).toEqual([{
      recetaId: 3, tieneTodo: false, tiene: [], faltan: [{ ingredienteId: 10, nombre: 'huevo', cantidad: 2, unidad: 'ud' }], cobertura: 0,
    }]);
  });
});

describe('recetasQueAprovechanDespensa', () => {
  it('quita las recetas sin nada de la despensa, ordena y usa los nombres del listado de recetas', async () => {
    query
      .mockResolvedValueOnce({
        rows: [
          { id: '1', titulo: 'Arroz con setas', imagen_url: null, tiempo_preparacion_min: 30, dificultad: 'media', valoracion_media: '4.50', num_resenas: 2, kcal_racion: '410.0', raciones: 2 },
          { id: '2', titulo: 'Tortilla', imagen_url: '/img/2', tiempo_preparacion_min: 15, dificultad: 'facil', valoracion_media: '0.00', num_resenas: 0, kcal_racion: null, raciones: 2 },
          { id: '3', titulo: 'Ensalada', imagen_url: null, tiempo_preparacion_min: 10, dificultad: 'facil', valoracion_media: '0.00', num_resenas: 0, kcal_racion: null, raciones: 2 },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          { receta_id: '1', ingrediente_id: '20', nombre: 'arroz', cantidad: '160.00', unidad: 'g' },
          { receta_id: '1', ingrediente_id: '30', nombre: 'setas', cantidad: '200.00', unidad: 'g' },
          { receta_id: '2', ingrediente_id: '10', nombre: 'huevo', cantidad: '4.00', unidad: 'ud' },
          { receta_id: '3', ingrediente_id: '40', nombre: 'lechuga', cantidad: '1.00', unidad: 'ud' },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          { ingrediente_id: '10', cantidad: '6.00', unidad: 'ud' },
          { ingrediente_id: '20', cantidad: '500.00', unidad: 'g' },
        ],
      });

    const items = await recetasQueAprovechanDespensa(7, {});

    expect(items).toEqual([
      {
        id: 2, titulo: 'Tortilla', imagen_url: '/img/2', tiempo_preparacion_min: 15, dificultad: 'facil',
        valoracion_media: 0, num_resenas: 0, kcal_racion: null,
        tieneTodo: true, tiene: [10], faltan: [], cobertura: 1,
      },
      {
        id: 1, titulo: 'Arroz con setas', imagen_url: null, tiempo_preparacion_min: 30, dificultad: 'media',
        valoracion_media: 4.5, num_resenas: 2, kcal_racion: 410,
        tieneTodo: false, tiene: [20], faltan: [{ ingredienteId: 30, nombre: 'setas', cantidad: 200, unidad: 'g' }], cobertura: 0.5,
      },
    ]);
  });
});
