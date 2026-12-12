import { beforeEach, describe, expect, it, vi } from 'vitest';

import { pool } from '../../src/db.js';
import { obtenerPreferencias } from '../../src/services/preferencias.service.js';
import { obtenerRecomendacionesReverse } from '../../src/services/reverse-recomendaciones.service.js';

vi.mock('../../src/db.js', () => ({
  pool: {
    query: vi.fn(),
  },
}));

vi.mock('../../src/services/preferencias.service.js', () => ({
  obtenerPreferencias: vi.fn(),
}));

describe('obtenerRecomendacionesReverse', () => {

  const recetas = [
    {
      id: '1',
      autor_id: '2',
      titulo: 'Pollo con arroz',
      imagen_url: '/pollo.jpg',
      dificultad: 'facil',
      tiempo_preparacion_min: 30,
      valoracion_media: 4,
      num_resenas: 10,
      kcal_racion: 500,
      proteinas_racion: 40,
      hidratos_racion: 50,
      grasas_racion: 15,
      azucares_racion: 5,
      categorias: ['1'],
      ingredientes: ['1', '2'],
    },
    {
      id: '2',
      autor_id: null,
      titulo: 'Pasta carbonara',
      imagen_url: '/pasta.jpg',
      dificultad: 'media',
      tiempo_preparacion_min: 40,
      valoracion_media: 5,
      num_resenas: 10,
      kcal_racion: 800,
      proteinas_racion: 20,
      hidratos_racion: 80,
      grasas_racion: 40,
      azucares_racion: 10,
      categorias: null,
      ingredientes: null,
    },
  ];

  const objetivos = {
    kcal_racion: 500,
    proteinas_racion: 40,
    hidratos_racion: 50,
    grasas_racion: 15,
    azucares_racion: 5,
  };

  const preparar = () => {
    vi.resetAllMocks();

    obtenerPreferencias.mockResolvedValue({
      categorias_favoritas: [],
      ingredientes_excluidos: [],
    });

    pool.query
      .mockResolvedValueOnce({ rows: recetas })
      .mockResolvedValueOnce({ rows: [] });
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
  }

  it('recupera y ordena las recetas con toda su información nutricional, aplica las preferencias y los ingredientes excluidos, aplica los filtros nutricionales y el límite de resultados y normaliza las reseñas y excluye las recetas ya valoradas', async () => {
    {

          const resultados = await obtenerRecomendacionesReverse('10', {
            objetivos,
          });

          expect(pool.query).toHaveBeenCalledTimes(2);
          expect(obtenerPreferencias).toHaveBeenCalledWith(10);

          expect(resultados.map(r => r.recetaId)).toEqual([1, 2]);

          expect(resultados[0]).toMatchObject({
            recetaId: 1,
            titulo: 'Pollo con arroz',
            imagen_url: '/pollo.jpg',
            dificultad: 'facil',
            tiempo_preparacion_min: 30,
            valoracion_media: 4,
            num_resenas: 10,
            kcal_racion: 500,
            proteinas_racion: 40,
            hidratos_racion: 50,
            grasas_racion: 15,
            azucares_racion: 5,
            similitudNutricional: 100,
          });
    }

    reiniciar();

    {

          obtenerPreferencias.mockResolvedValue({
            categorias_favoritas: ['1'],
            ingredientes_excluidos: ['2'],
          });

          const resultados = await obtenerRecomendacionesReverse(10, {
            objetivos,
          });

          expect(resultados.map(r => r.recetaId)).toEqual([2]);
    }

    reiniciar();

    {

          const resultados = await obtenerRecomendacionesReverse(10, {
            objetivos,
            filtros: {
              kcalMax: 600,
            },
            limite: 1,
          });

          expect(resultados.map(r => r.recetaId)).toEqual([1]);
    }

    reiniciar();

    {

          pool.query.mockReset();

          pool.query
            .mockResolvedValueOnce({ rows: recetas })
            .mockResolvedValueOnce({
              rows: [
                {
                  usuario_id: '10',
                  receta_id: '1',
                  puntuacion: '5',
                },
              ],
            });

          const resultados = await obtenerRecomendacionesReverse(10, {
            objetivos,
          });

          expect(resultados.map(r => r.recetaId)).toEqual([2]);
    }
  });

  it('gestiona un catálogo vacío y los parámetros por defecto y propaga los errores de PostgreSQL', async () => {

        pool.query.mockReset();

        pool.query
          .mockResolvedValueOnce({ rows: [] })
          .mockResolvedValueOnce({ rows: [] });

        const resultados = await obtenerRecomendacionesReverse(10);

        expect(resultados).toEqual([]);

    reiniciar();


        pool.query.mockReset();
        pool.query.mockRejectedValueOnce(
          new Error('Error de conexión')
        );

        await expect(
          obtenerRecomendacionesReverse(10, { objetivos })
        ).rejects.toThrow('Error de conexión');
  });

});