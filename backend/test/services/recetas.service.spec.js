import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  query: vi.fn(),
  connect: vi.fn(),
  calcularIngredientesNuevos: vi.fn(),
}));

vi.mock('../../src/db.js', () => ({
  pool: {
    query: simulados.query,
    connect: simulados.connect,
  },
}));

// Conserva el cálculo nutricional real y simula las llamadas externas.
vi.mock(
  '../../src/services/ingredientes.service.js',
  async (importOriginal) => ({
    ...(await importOriginal()),
    calcularIngredientesNuevos: simulados.calcularIngredientesNuevos,
  })
);

import {
  crearReceta,
  editarReceta,
  eliminarReceta,
  listarRecetas,
  obtenerReceta,
  recalcularNutricionReceta,
} from '../../src/services/recetas.service.js';

const preparar = () => vi.resetAllMocks();
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

describe('listarRecetas', () => {
  it('aplica los filtros, escapa el texto y calcula el desplazamiento de la página y filtra por autor cuando se indica', async () => {
    simulados.query
      .mockResolvedValueOnce({ rows: [{ total: 20 }] })
      .mockResolvedValueOnce({ rows: [{ id: 1 }] });

    const resultado = await listarRecetas({
      q: 'a_b',
      categorias: [2],
      tiempoMax: 30,
      kcalMax: 500,
      pagina: 3,
      limite: 8,
    });

    expect(simulados.query).toHaveBeenNthCalledWith(
      1,
      expect.any(String),
      ['%a\\_b%', 30, 500, 2]
    );

    expect(simulados.query).toHaveBeenNthCalledWith(
      2,
      expect.any(String),
      ['%a\\_b%', 30, 500, 2, 8, 16]
    );

    expect(resultado).toEqual({
      items: [{ id: 1 }],
      total: 20,
      pagina: 3,
      limite: 8,
    });

    reiniciar();

    simulados.query
      .mockResolvedValueOnce({ rows: [{ total: 1 }] })
      .mockResolvedValueOnce({ rows: [{ id: 3 }] });

    await listarRecetas({ q: '', categorias: [], autorId: 4, pagina: 1, limite: 8 });

    expect(simulados.query).toHaveBeenNthCalledWith(1, expect.stringContaining('r.autor_id = $1'), [4]);
    expect(simulados.query).toHaveBeenNthCalledWith(2, expect.any(String), [4, 8, 0]);

    simulados.query
      .mockResolvedValueOnce({ rows: [{ total: 0 }] })
      .mockResolvedValueOnce({ rows: [] });

    await listarRecetas({ q: '', categorias: [], pagina: 1, limite: 8 });

    expect(simulados.query.mock.calls[2][0], 'sin filtros').not.toContain('WHERE');
    expect(simulados.query.mock.calls[3][1], 'sin filtros').toEqual([8, 0]);
  });
});

describe('obtenerReceta', () => {
  it('devuelve null si la receta no existe y devuelve la receta con su autor, sus ingredientes y su nutrición', async () => {
    simulados.query.mockResolvedValueOnce({ rows: [] });

    expect(await obtenerReceta(99)).toBeNull();

    reiniciar();

    simulados.query
      .mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            raciones: 2,
            autor_id: 7,
            nombre_visible: 'Ismael',
            avatar_url: null,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            nombre: 'Leche',
            cantidad: 200,
            unidad: 'ml',
            kcal_100g: 64,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 54,
            numero: 1,
            instruccion: 'Mezclar',
            temporizador_segundos: null,
            imagen_url: '/api/recetas/1/pasos/54/imagen',
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ id: 2, nombre: 'Bebidas' }],
      });

    const resultado = await obtenerReceta(1);

    expect(resultado.autor).toEqual({
      id: 7,
      nombre_visible: 'Ismael',
      avatar_url: null,
    });

    expect(resultado.nutricion.por_racion.kcal).toBe(64);

    expect(resultado.pasos).toEqual([
      {
        id: 54,
        numero: 1,
        instruccion: 'Mezclar',
        temporizador_segundos: null,
        imagen_url: '/api/recetas/1/pasos/54/imagen',
      },
    ]);
  });
});

describe('eliminarReceta', () => {
  it('devuelve el resultado correcto cuando', async () => {
    for (const [_caso, rows, esperado] of [
      ['no hay receta', [], 'no_existe'],
      [
        'el usuario no es el autor',
        [{ autor_id: 8 }],
        'no_propietario',
      ],
      [
        'el usuario es el autor',
        [{ autor_id: 7 }],
        'eliminada',
      ],
    ]) {
      reiniciar();

      simulados.query.mockResolvedValue({ rows });

      expect(await eliminarReceta(1, 7)).toBe(esperado);
    }
  });
});

describe('crearReceta', () => {
  const datos = {
    titulo: 'Batido',
    descripcion: null,
    raciones: 2,
    tiempo_preparacion_min: 5,
    dificultad: 'facil',
    pasos: ['Mezclar'],
    categorias: [2],
    ingredientes: [
      {
        nombre: 'leche',
        cantidad: 200,
        unidad: 'ml',
      },
    ],
  };

  let client;

  const prepararPrueba = () => {
    client = {
      query: vi.fn(),
      release: vi.fn(),
    };

    simulados.connect.mockResolvedValue(client);
    simulados.calcularIngredientesNuevos.mockResolvedValue(new Map());

    client.query.mockImplementation(async (sql) => {
      if (sql.includes('INSERT INTO recetas (')) {
        return { rows: [{ id: 42 }] };
      }

            if (/SELECT\s+id\s+FROM\s+(?:public\.)?ingredientes\b/i.test(sql)) {
        return { rows: [{ id: 5 }] };
      }

      if (sql.includes('SELECT raciones')) {
        return { rows: [{ raciones: 2 }] };
      }

      if (/INSERT INTO (?:public\.)?pasos_receta\b/i.test(sql)) {
        return { rows: [{ id: 54 }] };
      }

      return { rows: [] };
    });
  };
  beforeEach(prepararPrueba);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
    prepararPrueba();
  }

  it('guarda la receta en una transacción y devuelve su id, deshace la transacción si algo falla y guarda los ingredientes nuevos con sus nutrientes y falla con INGREDIENTE_NO_EXISTE si no aparece en la base', async () => {
    expect(await crearReceta(7, datos)).toBe(42);

    expect(client.query).toHaveBeenCalledWith(
      expect.stringMatching(
        /INSERT INTO (?:public\.)?pasos_receta\b/i
      ),
      [42, 1, 'Mezclar', null]
    );

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('recetas_nutricion'),
      expect.any(Array)
    );

    expect(client.query).toHaveBeenLastCalledWith('COMMIT');
    expect(client.release).toHaveBeenCalled();

    reiniciar();

    const error = new Error('Fallo');

    client.query.mockImplementation(async (sql) => {
      if (sql.includes('INSERT INTO recetas (')) {
        throw error;
      }

      return { rows: [] };
    });

    await expect(crearReceta(7, datos)).rejects.toBe(error);

    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalled();

    reiniciar();

    simulados.calcularIngredientesNuevos.mockResolvedValue(new Map([
      ['leche', { kcal_100g: 64, proteinas_100g: 3.3, hidratos_100g: 4.8, azucares_100g: 5, grasas_100g: 3.6, gramos_por_unidad: 1030 }],
      ['sal', {}],
    ]));
    const conSal = { ...datos, ingredientes: [...datos.ingredientes, { nombre: 'SAL' }] };

    expect(await crearReceta(7, conSal)).toBe(42);
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO ingredientes'),
      ['Leche', 64, 3.3, 4.8, 5, 3.6, 1030]
    );
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO ingredientes'),
      ['Sal', null, null, null, null, null, null]
    );
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO receta_ingredientes'),
      [42, 5, null, null]
    );

    const original = client.query.getMockImplementation();
    client.query.mockImplementation(async (sql, valores) =>
      /SELECT\s+id\s+FROM\s+(?:public\.)?ingredientes\b/i.test(sql) ? { rows: [] } : original(sql, valores)
    );

    await expect(crearReceta(7, datos)).rejects.toMatchObject({ codigo: 'INGREDIENTE_NO_EXISTE', ingrediente: 'leche' });
    expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  });
});

describe('editarReceta', () => {
  const datos = {
    titulo: 'Batido',
    descripcion: null,
    raciones: 2,
    tiempo_preparacion_min: 5,
    dificultad: 'facil',
    pasos: ['Mezclar'],
    categorias: [2],
    ingredientes: [
      {
        nombre: 'leche',
        cantidad: 200,
        unidad: 'ml',
      },
    ],
  };

  let client;

  const preparar2 = () => {
    client = {
      query: vi.fn(),
      release: vi.fn(),
    };

    simulados.connect.mockResolvedValue(client);

    simulados.calcularIngredientesNuevos.mockResolvedValue(
      new Map([['leche', { kcal_100g: 64 }]])
    );

    client.query.mockImplementation(async (sql) => {
      if (/SELECT\s+id\s+FROM\s+(?:public\.)?ingredientes\b/i.test(sql)) {
        return { rows: [{ id: 5 }] };
      }

      if (sql.includes('SELECT raciones')) {
        return { rows: [{ raciones: 2 }] };
      }

      if (/INSERT INTO (?:public\.)?pasos_receta\b/i.test(sql)) {
        return { rows: [{ id: 54 }] };
      }

      return { rows: [] };
    });
  };
  beforeEach(preparar2);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
    preparar2();
  }

  it('no edita nada cuando', async () => {
    for (const [_caso, rows, esperado] of [
      ['no hay receta', [], 'no_existe'],
      [
        'el usuario no es el autor',
        [{ autor_id: 8 }],
        'no_propietario',
      ],
    ]) {
      reiniciar();

      simulados.query.mockResolvedValue({ rows });

      expect(await editarReceta(1, 7, datos)).toBe(esperado);
      expect(simulados.connect).not.toHaveBeenCalled();
    }
  });

  it('actualiza la receta y excluye del borrado los pasos guardados, deshace la transacción si algo falla y conserva los pasos que ya existían, mantiene su temporizador si no llega otro y guarda los ingredientes nuevos', async () => {
    simulados.query.mockResolvedValue({
      rows: [{ autor_id: 7 }],
    });

    expect(await editarReceta(1, 7, datos)).toBe('editada');

    expect(client.query).toHaveBeenCalledWith(
      expect.stringMatching(
        /INSERT INTO (?:public\.)?pasos_receta\b/i
      ),
      [1, 1, 'Mezclar', null]
    );

    expect(client.query).toHaveBeenCalledWith(
      expect.stringMatching(
        /DELETE FROM (?:public\.)?pasos_receta\s+WHERE receta_id = \$1\s+AND NOT\s*\(id\s*=\s*ANY\(\$2::bigint\[\]\)\)/i
      ),
      [1, [54]]
    );

    expect(client.query).toHaveBeenLastCalledWith('COMMIT');
    expect(client.release).toHaveBeenCalled();

    reiniciar();

    const error = new Error('Fallo');

    simulados.query.mockResolvedValue({
      rows: [{ autor_id: 7 }],
    });

    client.query.mockImplementation(async (sql) => {
      if (sql.includes('UPDATE recetas')) {
        throw error;
      }

      return { rows: [] };
    });

    await expect(editarReceta(1, 7, datos)).rejects.toBe(error);

    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalled();

    reiniciar();

    simulados.query.mockResolvedValue({ rows: [{ autor_id: 7 }] });
    simulados.calcularIngredientesNuevos.mockResolvedValue(new Map([['leche', { kcal_100g: 64 }], ['agua', {}]]));
    const original = client.query.getMockImplementation();
    client.query.mockImplementation(async (sql, valores) =>
      sql.includes('SELECT id, numero, temporizador_segundos')
        ? { rows: [{ id: '11', numero: 1, temporizador_segundos: 90 }, { id: '12', numero: 2, temporizador_segundos: null }] }
        : original(sql, valores)
    );

    const resultado = await editarReceta(1, 7, {
      ...datos,
      pasos: [' Mezclar bien ', { id: 12, instruccion: 'Servir', temporizador_segundos: 30 }, { instruccion: 'Decorar' }],
      ingredientes: [...datos.ingredientes, { nombre: 'agua', cantidad: 1, unidad: 'l' }, { nombre: 'sal' }],
    });

    expect(resultado).toBe('editada');
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE public.pasos_receta'), [1, 'Mezclar bien', 90, '11', 1]);
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE public.pasos_receta'), [2, 'Servir', 30, 12, 1]);
    expect(client.query).toHaveBeenCalledWith(expect.stringMatching(/INSERT INTO (?:public\.)?pasos_receta\b/i), [1, 3, 'Decorar', null]);
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining('DELETE FROM public.pasos_receta'), [1, ['11', 12, 54]]);
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO ingredientes'), ['Agua', null, null, null, null, null, null]);
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO receta_ingredientes'), [1, 5, null, null]);
  });

  it('falla con PASO_INVALIDO ante un paso ajeno o repetido y con INGREDIENTE_NO_EXISTE si no aparece, deshaciendo la transacción', async () => {
    simulados.query.mockResolvedValue({ rows: [{ autor_id: 7 }] });
    const original = client.query.getMockImplementation();
    let ingredienteExiste = true;
    client.query.mockImplementation(async (sql, valores) => {
      if (sql.includes('SELECT id, numero, temporizador_segundos')) return { rows: [{ id: '11', numero: 1, temporizador_segundos: null }] };
      if (/SELECT\s+id\s+FROM\s+(?:public\.)?ingredientes\b/i.test(sql) && !ingredienteExiste) return { rows: [] };
      return original(sql, valores);
    });

    await expect(editarReceta(1, 7, { ...datos, pasos: [{ id: 99, instruccion: 'Ajeno' }] }))
      .rejects.toMatchObject({ codigo: 'PASO_INVALIDO' });
    await expect(editarReceta(1, 7, { ...datos, pasos: [{ id: 11, instruccion: 'Uno' }, { id: 11, instruccion: 'Otro' }] }))
      .rejects.toMatchObject({ codigo: 'PASO_INVALIDO' });

    ingredienteExiste = false;
    await expect(editarReceta(1, 7, datos)).rejects.toMatchObject({ codigo: 'INGREDIENTE_NO_EXISTE', ingrediente: 'leche' });

    expect(client.query.mock.calls.filter(([sql]) => sql === 'ROLLBACK')).toHaveLength(3);
    expect(client.release).toHaveBeenCalledTimes(3);
  });
});

describe('recalcularNutricionReceta', () => {
  it('guarda la nutrición por ración de la receta', async () => {
    const client = {
      query: vi.fn(),
    };

    client.query
      .mockResolvedValueOnce({
        rows: [{ raciones: 2 }],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            nombre: 'Leche',
            cantidad: 200,
            unidad: 'ml',
            kcal_100g: 64,
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [] });

    await recalcularNutricionReceta(client, 1);

    expect(client.query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('recetas_nutricion'),
      [1, 64, null, null, null, null]
    );
  });
});