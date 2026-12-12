import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/db.js', () => ({
  pool: {
    query: vi.fn(),
    connect: vi.fn(),
  },
}));

import { pool } from '../../src/db.js';
import {
  validarPreferencias,
  obtenerPreferencias,
  guardarPreferencias,
} from '../../src/services/preferencias.service.js';

describe('Validación de preferencias', () => {
  it('ordena las listas sin modificar los datos originales y acepta ambas listas vacías', () => {
    const datos = {
      categorias_favoritas: [5, 2],
      ingredientes_excluidos: [12, 3],
    };

    expect(validarPreferencias(datos)).toEqual({
      categorias_favoritas: [2, 5],
      ingredientes_excluidos: [3, 12],
    });

    expect(datos).toEqual({
      categorias_favoritas: [5, 2],
      ingredientes_excluidos: [12, 3],
    });

    vi.clearAllMocks();

    expect(validarPreferencias({
      categorias_favoritas: [],
      ingredientes_excluidos: [],
    })).toEqual({
      categorias_favoritas: [],
      ingredientes_excluidos: [],
    });
  });

  it('rechaza un cuerpo que no es un objeto', () => {
    for (const datos of [null, undefined, [], 'texto']) {
      vi.clearAllMocks();

      expect(() => validarPreferencias(datos))
        .toThrow('Debes enviar un objeto JSON.');
    }
  });

  it('rechaza campos adicionales, incluida la identidad', () => {
    expect(() => validarPreferencias({
      usuario_id: 99,
      categorias_favoritas: [],
      ingredientes_excluidos: [],
    })).toThrow(
      'Solo se permiten categorias_favoritas e ingredientes_excluidos.'
    );
  });

  it('exige la lista', () => {
    for (const campo of [
      'categorias_favoritas',
      'ingredientes_excluidos',
    ]) {
      vi.clearAllMocks();

      const datos = {
        categorias_favoritas: [],
        ingredientes_excluidos: [],
      };
      delete datos[campo];

      expect(() => validarPreferencias(datos))
        .toThrow(`${campo} debe ser una lista.`);
    }
  });

  it('rechaza un identificador inválido', () => {
    for (const id of [0, -1, 1.5, '2', null, Number.MAX_SAFE_INTEGER + 1]) {
      vi.clearAllMocks();

      expect(() => validarPreferencias({
        categorias_favoritas: [],
        ingredientes_excluidos: [id],
      })).toThrow(
        'ingredientes_excluidos debe contener identificadores enteros positivos válidos.'
      );
    }
  });

  it('rechaza una categoría fuera del rango INTEGER', () => {
    expect(() => validarPreferencias({
      categorias_favoritas: [2147483648],
      ingredientes_excluidos: [],
    })).toThrow(
      'categorias_favoritas debe contener identificadores enteros positivos válidos.'
    );
  });

  it('rechaza duplicados en', () => {
    for (const campo of [
      'categorias_favoritas',
      'ingredientes_excluidos',
    ]) {
      vi.clearAllMocks();

      const datos = {
        categorias_favoritas: [],
        ingredientes_excluidos: [],
        [campo]: [2, 2],
      };

      expect(() => validarPreferencias(datos))
        .toThrow(`${campo} no puede contener duplicados.`);
    }
  });

  it('rechaza más de 100 elementos en', () => {
    for (const campo of [
      'categorias_favoritas',
      'ingredientes_excluidos',
    ]) {
      vi.clearAllMocks();

      const datos = {
        categorias_favoritas: [],
        ingredientes_excluidos: [],
        [campo]: Array.from({ length: 101 }, (_, i) => i + 1),
      };

      expect(() => validarPreferencias(datos))
        .toThrow(`${campo} no puede contener más de 100 elementos.`);
    }
  });
});

describe('Persistencia de preferencias', () => {
  let conexion;

  const preparar = () => {
    vi.resetAllMocks();

    conexion = {
      query: vi.fn().mockResolvedValue({ rows: [] }),
      release: vi.fn(),
    };

    pool.connect.mockResolvedValue(conexion);
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
  }

  function prepararGuardado(categorias = [2], ingredientes = [12]) {
    conexion.query.mockImplementation(async (sql) => {
      if (sql.includes('FROM public.categorias')) {
        return { rows: categorias.map(id => ({ id })) };
      }

      if (sql.includes('FROM public.ingredientes')) {
        return { rows: ingredientes.map(id => ({ id })) };
      }

      if (sql.includes('AS categorias_favoritas')) {
        return {
          rows: [{
            categorias_favoritas: categorias,
            ingredientes_excluidos: ingredientes,
          }],
        };
      }

      return { rows: [] };
    });
  }

  function sentencias() {
    return conexion.query.mock.calls.map(([sql]) => sql.trim());
  }

  it('consulta las preferencias del usuario y convierte los IDs a números, devuelve listas vacías cuando no hay preferencias, rechaza datos inválidos sin solicitar una conexión y guarda ambas listas y confirma la transacción', async () => {
    pool.query.mockResolvedValue({
      rows: [{
        categorias_favoritas: [2],
        ingredientes_excluidos: ['12'],
      }],
    });

    expect(await obtenerPreferencias(7)).toEqual({
      categorias_favoritas: [2],
      ingredientes_excluidos: [12],
    });

    expect(pool.query).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      [7]
    );

    reiniciar();

    pool.query.mockResolvedValue({
      rows: [{
        categorias_favoritas: [],
        ingredientes_excluidos: [],
      }],
    });

    expect(await obtenerPreferencias(7)).toEqual({
      categorias_favoritas: [],
      ingredientes_excluidos: [],
    });

    reiniciar();

    await expect(guardarPreferencias(7, {}))
      .rejects.toMatchObject({ status: 400 });

    expect(pool.connect).not.toHaveBeenCalled();

    reiniciar();

    prepararGuardado();

    const resultado = await guardarPreferencias(7, {
      categorias_favoritas: [2],
      ingredientes_excluidos: [12],
    });

    expect(resultado).toEqual({
      categorias_favoritas: [2],
      ingredientes_excluidos: [12],
    });

    expect(sentencias()[0]).toBe('BEGIN');
    expect(sentencias().at(-1)).toBe('COMMIT');
    expect(sentencias()).not.toContain('ROLLBACK');

    expect(conexion.query).toHaveBeenCalledWith(
      expect.stringContaining(
        'INSERT INTO public.preferencias_usuario_categorias'
      ),
      [7, [2]]
    );

    expect(conexion.query).toHaveBeenCalledWith(
      expect.stringContaining(
        'INSERT INTO public.preferencias_usuario_ingredientes_excluidos'
      ),
      [7, [12]]
    );

    expect(conexion.release)
      .toHaveBeenCalledExactlyOnceWith(undefined);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('permite vaciar las preferencias y confirma la operación, revierte si una categoría no existe, revierte si un ingrediente no existe, revierte y libera la conexión si falla una inserción y descarta la conexión si también falla el rollback', async () => {
    prepararGuardado([], []);

    expect(await guardarPreferencias(7, {
      categorias_favoritas: [],
      ingredientes_excluidos: [],
    })).toEqual({
      categorias_favoritas: [],
      ingredientes_excluidos: [],
    });

    expect(conexion.query).toHaveBeenCalledWith(
      expect.stringContaining(
        'DELETE FROM public.preferencias_usuario_categorias'
      ),
      [7]
    );

    expect(conexion.query).toHaveBeenCalledWith(
      expect.stringContaining(
        'DELETE FROM public.preferencias_usuario_ingredientes_excluidos'
      ),
      [7]
    );

    expect(sentencias().at(-1)).toBe('COMMIT');
    expect(conexion.release).toHaveBeenCalledTimes(1);

    reiniciar();

    prepararGuardado([], [12]);

    await expect(guardarPreferencias(7, {
      categorias_favoritas: [2],
      ingredientes_excluidos: [12],
    })).rejects.toMatchObject({
      status: 400,
      message: 'Alguna de las categorías seleccionadas no existe.',
    });

    expect(sentencias().at(-1)).toBe('ROLLBACK');
    expect(sentencias()).not.toContain('COMMIT');
    expect(sentencias().some(sql => sql.startsWith('DELETE')))
      .toBe(false);
    expect(conexion.release).toHaveBeenCalledTimes(1);

    reiniciar();

    prepararGuardado([2], []);

    await expect(guardarPreferencias(7, {
      categorias_favoritas: [2],
      ingredientes_excluidos: [12],
    })).rejects.toMatchObject({
      status: 400,
      message: 'Alguno de los ingredientes seleccionados no existe.',
    });

    expect(sentencias().at(-1)).toBe('ROLLBACK');
    expect(sentencias()).not.toContain('COMMIT');
    expect(sentencias().some(sql => sql.startsWith('DELETE')))
      .toBe(false);
    expect(conexion.release).toHaveBeenCalledTimes(1);

    reiniciar();

    prepararGuardado();
    const funcionamientoNormal = conexion.query.getMockImplementation();
    const error = new Error('Fallo al insertar categorías');

    conexion.query.mockImplementation(async (sql, valores) => {
      if (
        sql.includes(
          'INSERT INTO public.preferencias_usuario_categorias'
        )
      ) {
        throw error;
      }

      return funcionamientoNormal(sql, valores);
    });

    await expect(guardarPreferencias(7, {
      categorias_favoritas: [2],
      ingredientes_excluidos: [12],
    })).rejects.toBe(error);

    expect(sentencias().at(-1)).toBe('ROLLBACK');
    expect(sentencias()).not.toContain('COMMIT');
    expect(conexion.release)
      .toHaveBeenCalledExactlyOnceWith(undefined);

    reiniciar();

    const errorOriginal = new Error('Fallo de operación');
    const errorRollback = new Error('Fallo de rollback');

    conexion.query
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(errorOriginal)
      .mockRejectedValueOnce(errorRollback);

    await expect(guardarPreferencias(7, {
      categorias_favoritas: [],
      ingredientes_excluidos: [],
    })).rejects.toBe(errorOriginal);

    expect(conexion.release)
      .toHaveBeenCalledExactlyOnceWith(errorRollback);
  });

  it('propaga un fallo al obtener la conexión', async () => {
    const error = new Error('No hay conexión');
    pool.connect.mockRejectedValue(error);

    await expect(guardarPreferencias(7, {
      categorias_favoritas: [],
      ingredientes_excluidos: [],
    })).rejects.toBe(error);

    expect(conexion.query).not.toHaveBeenCalled();
    expect(conexion.release).not.toHaveBeenCalled();
  });
});