import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  query: vi.fn(),
  preferencias: vi.fn(),
}));

vi.mock('../../src/db.js', () => ({
  pool: { query: simulados.query },
}));

vi.mock('../../src/services/preferencias.service.js', () => ({
  obtenerPreferencias: simulados.preferencias,
}));

import {
  obtenerRecomendaciones,
} from '../../src/services/recomendaciones.service.js';

function receta(id, cambios = {}) {
  return {
    id: String(id),
    autor_id: '20',
    titulo: `Receta ${id}`,
    imagen_url: null,
    dificultad: 'facil',
    tiempo_preparacion_min: '20',
    valoracion_media: '4',
    num_resenas: '1',
    kcal_racion: '350',
    categorias: ['2'],
    ingredientes: ['10'],
    ...cambios,
  };
}

function prepararDatos(recetas, resenas = []) {
  simulados.query
    .mockResolvedValueOnce({ rows: recetas })
    .mockResolvedValueOnce({ rows: resenas });
}

describe('obtenerRecomendaciones', () => {
  const preparar = () => {
    vi.resetAllMocks();

    simulados.preferencias.mockResolvedValue({
      categorias_favoritas: [],
      ingredientes_excluidos: [],
    });
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
  }

  it('normaliza identificadores de texto y excluye recetas propias, reseñadas y con ingredientes excluidos, conserva el orden del algoritmo al añadir los datos de las recetas y aplica los filtros y el límite solicitados', async () => {
    {

          prepararDatos(
            [
              receta(1, { autor_id: '7' }),
              receta(2),
              receta(3, { ingredientes: ['99'] }),
              receta(4),
            ],
            [
              { usuario_id: '7', receta_id: '2', puntuacion: '4' },
              { usuario_id: '8', receta_id: '4', puntuacion: '5' },
            ]
          );

          simulados.preferencias.mockResolvedValue({
            categorias_favoritas: ['2'],
            ingredientes_excluidos: ['99'],
          });

          const resultado = await obtenerRecomendaciones('7');

          expect(resultado).toHaveLength(1);
          expect(resultado[0]).toMatchObject({
            recetaId: 4,
            titulo: 'Receta 4',
            tiempo_preparacion_min: 20,
            valoracion_media: 4,
            num_resenas: 1,
            kcal_racion: 350,
          });

          expect(simulados.preferencias).toHaveBeenCalledWith(7);
    }

    reiniciar();

    {

          prepararDatos([
            receta(1, { valoracion_media: '2', num_resenas: '10' }),
            receta(2, { valoracion_media: '5', num_resenas: '10' }),
          ]);

          const resultado = await obtenerRecomendaciones(7);

          expect(resultado.map(r => r.recetaId)).toEqual([2, 1]);
          expect(resultado.map(r => r.titulo)).toEqual([
            'Receta 2',
            'Receta 1',
          ]);

          expect(resultado[0].puntuacion)
            .toBeGreaterThan(resultado[1].puntuacion);
    }

    reiniciar();

    {

          prepararDatos([
            receta(1, { tiempo_preparacion_min: '60' }),
            receta(2, { kcal_racion: '800' }),
            receta(3, { categorias: ['3'] }),
            receta(4, { kcal_racion: null }),
            receta(5),
            receta(6),
          ]);

          const resultado = await obtenerRecomendaciones(7, {
            filtros: {
              tiempoMax: 30,
              kcalMax: 400,
              categoria: 2,
            },
            limite: 1,
          });

          expect(resultado).toHaveLength(1);
          expect(resultado[0].recetaId).toBe(5);
    }
  });

  it('mantiene las calorías desconocidas cuando no hay filtro nutricional, devuelve una lista vacía cuando el catálogo está vacío, propaga los errores de la base de datos y acepta una receta sin autor, tiempo, calorías, categorías ni ingredientes', async () => {
    {

          prepararDatos([
            receta(1, {
              kcal_racion: null,
              categorias: [],
              ingredientes: [],
            }),
          ]);

          const resultado = await obtenerRecomendaciones(7);

          expect(resultado).toHaveLength(1);
          expect(resultado[0].kcal_racion).toBeNull();
    }

    reiniciar();


        prepararDatos([]);

        await expect(obtenerRecomendaciones(7)).resolves.toEqual([]);

    reiniciar();


        const error = new Error('Fallo de conexión');
        simulados.query.mockRejectedValueOnce(error);

        await expect(obtenerRecomendaciones(7)).rejects.toBe(error);

    reiniciar();

    {

          prepararDatos([
            receta(1, {
              autor_id: null,
              tiempo_preparacion_min: null,
              kcal_racion: null,
              categorias: null,
              ingredientes: null,
            }),
          ]);

          const [resultado] = await obtenerRecomendaciones(7);

          expect(resultado).toMatchObject({ recetaId: 1, titulo: 'Receta 1' });
          expect(resultado.tiempo_preparacion_min).toBeNull();
          expect(resultado.kcal_racion).toBeNull();
    }
  });

  it('rechaza identificadores o valores numéricos que faltan o no son válidos', async () => {

        await expect(obtenerRecomendaciones(null))
          .rejects.toThrow('Falta un identificador necesario para recomendar.');
        await expect(obtenerRecomendaciones('x'))
          .rejects.toThrow('Identificador inválido en los datos del recomendador.');
        expect(simulados.query).not.toHaveBeenCalled();

        prepararDatos([receta(1, { valoracion_media: null })]);
        await expect(obtenerRecomendaciones(7))
          .rejects.toThrow('Falta un valor numérico necesario para recomendar.');

        prepararDatos([receta(1, { valoracion_media: 'abc' })]);
        await expect(obtenerRecomendaciones(7))
          .rejects.toThrow('Valor numérico inválido en los datos del recomendador.');
  });
});