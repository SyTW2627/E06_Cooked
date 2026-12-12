import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  connect: vi.fn(),
}));

vi.mock('../../src/db.js', () => ({
  pool: {
    connect: simulados.connect,
  },
}));

import {
  obtenerTemporizador,
  iniciarTemporizador,
  pausarTemporizador,
  ampliarTemporizador,
} from '../../src/services/temporizadores.service.js';

const AHORA = '2030-01-01T12:00:00.000Z';

let client;
let preparacion;
let paso;
let temporizador;

function crearTemporizador(cambios = {}) {
  return {
    paso_id: 54,
    duracion_segundos: 300,
    restantes_segundos: 300,
    estado: 'listo',
    termina_en: null,
    actualizado_en: AHORA,
    ...cambios,
  };
}

const preparar = () => {
  vi.resetAllMocks();

  preparacion = {
    estado: 'en_curso',
    paso_actual: 1,
  };

  paso = {
    id: 54,
    numero: 1,
    temporizador_segundos: 300,
    completado_en: null,
  };

  temporizador = crearTemporizador();

  client = {
    query: vi.fn(),
    release: vi.fn(),
  };

  simulados.connect.mockResolvedValue(client);

  client.query.mockImplementation(async (sql, parametros) => {
    const consulta = sql.replace(/\s+/g, ' ').trim();

    if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(consulta)) {
      return { rows: [] };
    }

    if (consulta.startsWith('SELECT clock_timestamp()')) {
      return { rows: [{ ahora: AHORA }] };
    }

    if (
      consulta.startsWith('SELECT') &&
      consulta.includes('FROM public.preparaciones ')
    ) {
      return {
        rows: preparacion ? [{ ...preparacion }] : [],
      };
    }

    if (
      consulta.startsWith('SELECT') &&
      consulta.includes('FROM public.preparacion_pasos ')
    ) {
      return {
        rows: paso ? [{ ...paso }] : [],
      };
    }

    if (
      consulta.startsWith('SELECT') &&
      consulta.includes('FROM public.preparacion_temporizadores ')
    ) {
      return {
        rows: temporizador ? [{ ...temporizador }] : [],
      };
    }

    if (
      consulta.startsWith('UPDATE public.preparacion_temporizadores ')
    ) {
      const [
        pasoId,
        duracion,
        restantes,
        estado,
        terminaEn,
      ] = parametros;

      temporizador = {
        paso_id: pasoId,
        duracion_segundos: duracion,
        restantes_segundos: restantes,
        estado,
        termina_en: terminaEn,
        actualizado_en: AHORA,
      };

      return { rows: [{ ...temporizador }] };
    }

    throw new Error(`Consulta no prevista en el test: ${consulta}`);
  });
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

describe('obtenerTemporizador', () => {
  it('consulta el temporizador usando la hora del servidor, devuelve null si el paso no necesita temporizador, calcula los segundos restantes de una cuenta en marcha, redondea hacia arriba las fracciones de segundo y reconoce y guarda que una cuenta ha terminado', async () => {
    {
      const resultado = await obtenerTemporizador(7, 12, 54);

      expect(resultado).toEqual({
        temporizador: crearTemporizador(),
        servidor_ahora: AHORA,
      });

      expect(client.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id = $1 AND usuario_id = $2'),
        [12, 7]
      );

      expect(client.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id = $1 AND preparacion_id = $2'),
        [54, 12]
      );

      expect(client.query).toHaveBeenLastCalledWith('COMMIT');
      expect(client.release).toHaveBeenCalledOnce();
    }

    reiniciar();

    {
      paso.temporizador_segundos = null;
      temporizador = null;

      const resultado = await obtenerTemporizador(7, 12, 54);

      expect(resultado).toEqual({
        temporizador: null,
        servidor_ahora: AHORA,
      });

      expect(client.query).toHaveBeenLastCalledWith('COMMIT');
    }

    reiniciar();

    {
      temporizador = crearTemporizador({
        estado: 'en_marcha',
        termina_en: '2030-01-01T12:01:30.000Z',
      });

      const resultado = await obtenerTemporizador(7, 12, 54);

      expect(resultado.temporizador.restantes_segundos).toBe(90);
      expect(resultado.temporizador.estado).toBe('en_marcha');
    }

    reiniciar();

    {
      temporizador = crearTemporizador({
        estado: 'en_marcha',
        termina_en: '2030-01-01T12:00:00.250Z',
      });

      const resultado = await obtenerTemporizador(7, 12, 54);

      expect(resultado.temporizador.restantes_segundos).toBe(1);
    }

    reiniciar();

    {
      temporizador = crearTemporizador({
        estado: 'en_marcha',
        termina_en: '2030-01-01T11:59:59.000Z',
      });

      const resultado = await obtenerTemporizador(7, 12, 54);

      expect(resultado.temporizador).toMatchObject({
        estado: 'finalizado',
        restantes_segundos: 0,
        termina_en: null,
      });

      expect(temporizador.estado).toBe('finalizado');
      expect(client.query).toHaveBeenLastCalledWith('COMMIT');
    }
  });

  it('rechaza una preparación inexistente o ajena, rechaza un paso que no pertenece a la preparación y detecta que falta un temporizador que debería existir', async () => {
    preparacion = null;

    await expect(
      obtenerTemporizador(7, 12, 54)
    ).rejects.toMatchObject({ status: 404 });

    expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalledOnce();

    reiniciar();

    paso = null;

    await expect(
      obtenerTemporizador(7, 12, 54)
    ).rejects.toMatchObject({ status: 404 });

    expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');

    reiniciar();

    temporizador = null;

    await expect(
      obtenerTemporizador(7, 12, 54)
    ).rejects.toMatchObject({ status: 409 });
  });
});

describe('iniciarTemporizador', () => {
  it('inicia una cuenta lista, reanuda una cuenta con el tiempo que quedaba, no reinicia una cuenta que ya está en marcha y rechaza reiniciar un temporizador finalizado sin añadir tiempo', async () => {
    {
      const resultado = await iniciarTemporizador(7, 12, 54);

      expect(resultado.temporizador.estado).toBe('en_marcha');
      expect(resultado.temporizador.restantes_segundos).toBe(300);

      expect(
        new Date(resultado.temporizador.termina_en).toISOString()
      ).toBe('2030-01-01T12:05:00.000Z');
    }

    reiniciar();

    {
      temporizador = crearTemporizador({
        estado: 'pausado',
        restantes_segundos: 75,
      });

      const resultado = await iniciarTemporizador(7, 12, 54);

      expect(resultado.temporizador.estado).toBe('en_marcha');
      expect(resultado.temporizador.restantes_segundos).toBe(75);

      expect(
        new Date(resultado.temporizador.termina_en).toISOString()
      ).toBe('2030-01-01T12:01:15.000Z');
    }

    reiniciar();

    {
      const fechaFinal = '2030-01-01T12:02:00.000Z';

      temporizador = crearTemporizador({
        estado: 'en_marcha',
        termina_en: fechaFinal,
      });

      const resultado = await iniciarTemporizador(7, 12, 54);

      expect(resultado.temporizador.termina_en).toBe(fechaFinal);
      expect(resultado.temporizador.restantes_segundos).toBe(120);

      expect(
        client.query.mock.calls.some(([sql]) =>
          /^\s*UPDATE public\.preparacion_temporizadores/i.test(sql)
        )
      ).toBe(false);
    }

    reiniciar();

    temporizador = crearTemporizador({
      estado: 'finalizado',
      restantes_segundos: 0,
    });

    await expect(
      iniciarTemporizador(7, 12, 54)
    ).rejects.toMatchObject({ status: 409 });
  });
});

describe('pausarTemporizador', () => {
  it('guarda el tiempo restante y elimina la fecha de finalización, mantiene el tiempo si ya estaba pausado, rechaza pausar un temporizador que todavía no se ha iniciado y devuelve finalizado si el tiempo ya ha vencido', async () => {
    {
      temporizador = crearTemporizador({
        estado: 'en_marcha',
        termina_en: '2030-01-01T12:01:30.000Z',
      });

      const resultado = await pausarTemporizador(7, 12, 54);

      expect(resultado.temporizador).toMatchObject({
        estado: 'pausado',
        restantes_segundos: 90,
        termina_en: null,
      });
    }

    reiniciar();

    {
      temporizador = crearTemporizador({
        estado: 'pausado',
        restantes_segundos: 90,
      });

      const resultado = await pausarTemporizador(7, 12, 54);

      expect(resultado.temporizador).toMatchObject({
        estado: 'pausado',
        restantes_segundos: 90,
        termina_en: null,
      });
    }

    reiniciar();

    await expect(
      pausarTemporizador(7, 12, 54)
    ).rejects.toMatchObject({ status: 409 });

    reiniciar();

    {
      temporizador = crearTemporizador({
        estado: 'en_marcha',
        termina_en: AHORA,
      });

      const resultado = await pausarTemporizador(7, 12, 54);

      expect(resultado.temporizador).toMatchObject({
        estado: 'finalizado',
        restantes_segundos: 0,
        termina_en: null,
      });
    }
  });
});

describe('ampliarTemporizador', () => {
  it('añade minutos a una cuenta lista sin iniciarla, amplía una cuenta en marcha conservando las fracciones de segundo, añade minutos a una cuenta pausada sin reanudarla y prepara tiempo adicional en una cuenta finalizada', async () => {
    {
      const resultado = await ampliarTemporizador(7, 12, 54, 2);

      expect(resultado.temporizador).toMatchObject({
        duracion_segundos: 420,
        restantes_segundos: 420,
        estado: 'listo',
        termina_en: null,
      });
    }

    reiniciar();

    {
      temporizador = crearTemporizador({
        estado: 'en_marcha',
        termina_en: '2030-01-01T12:01:30.250Z',
      });

      const resultado = await ampliarTemporizador(7, 12, 54, 2);

      expect(resultado.temporizador.duracion_segundos).toBe(420);
      expect(resultado.temporizador.restantes_segundos).toBe(211);
      expect(resultado.temporizador.estado).toBe('en_marcha');

      expect(
        new Date(resultado.temporizador.termina_en).toISOString()
      ).toBe('2030-01-01T12:03:30.250Z');
    }

    reiniciar();

    {
      temporizador = crearTemporizador({
        estado: 'pausado',
        restantes_segundos: 90,
      });

      const resultado = await ampliarTemporizador(7, 12, 54, 2);

      expect(resultado.temporizador).toMatchObject({
        duracion_segundos: 420,
        restantes_segundos: 210,
        estado: 'pausado',
        termina_en: null,
      });
    }

    reiniciar();

    {
      temporizador = crearTemporizador({
        estado: 'finalizado',
        restantes_segundos: 0,
      });

      const resultado = await ampliarTemporizador(7, 12, 54, 2);

      expect(resultado.temporizador).toMatchObject({
        duracion_segundos: 420,
        restantes_segundos: 120,
        estado: 'pausado',
        termina_en: null,
      });
    }
  });

  it('reconoce el vencimiento antes de añadir minutos', async () => {
    temporizador = crearTemporizador({
      estado: 'en_marcha',
      termina_en: '2030-01-01T11:59:00.000Z',
    });

    const resultado = await ampliarTemporizador(7, 12, 54, 1);

    expect(resultado.temporizador).toMatchObject({
      duracion_segundos: 360,
      restantes_segundos: 60,
      estado: 'pausado',
      termina_en: null,
    });
  });

  it('rechaza minutos no válidos', () => {
    for (const minutos of [0, -1, 1.5, 1441, '2', null, undefined]) {
      reiniciar();

      expect(() =>
        ampliarTemporizador(7, 12, 54, minutos)
      ).toThrow();

      expect(simulados.connect).not.toHaveBeenCalled();
    }
  });

  it('impide superar la capacidad de la columna integer', async () => {
    temporizador = crearTemporizador({
      duracion_segundos: 2147483640,
      restantes_segundos: 2147483640,
    });

    await expect(
      ampliarTemporizador(7, 12, 54, 1)
    ).rejects.toMatchObject({ status: 400 });

    expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
  });
});

describe('restricciones de modificación', () => {
  const operaciones = [
    ['iniciar', () => iniciarTemporizador(7, 12, 54)],
    ['pausar', () => pausarTemporizador(7, 12, 54)],
    ['ampliar', () => ampliarTemporizador(7, 12, 54, 1)],
  ];

  it('rechaza una preparación pausada', async () => {
    for (const [_nombre, ejecutar] of operaciones) {
      reiniciar();

      preparacion.estado = 'pausada';

      await expect(ejecutar()).rejects.toMatchObject({
        status: 409,
      });

      expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
      expect(client.release).toHaveBeenCalledOnce();
    }
  });

  it('rechaza un paso posterior al actual', async () => {
    for (const [_nombre, ejecutar] of operaciones) {
      reiniciar();

      paso.numero = 2;

      await expect(ejecutar()).rejects.toMatchObject({
        status: 409,
      });
    }
  });

  it('rechaza un paso ya completado', async () => {
    for (const [_nombre, ejecutar] of operaciones) {
      reiniciar();

      paso.completado_en = AHORA;

      await expect(ejecutar()).rejects.toMatchObject({
        status: 409,
      });
    }
  });
});

describe('errores de base de datos', () => {
  it('deshace la transacción y libera la conexión si falla una consulta', async () => {
    const error = new Error('Base de datos no disponible');

    client.query.mockRejectedValueOnce(error);

    await expect(
      obtenerTemporizador(7, 12, 54)
    ).rejects.toBe(error);

    expect(client.query).toHaveBeenLastCalledWith('ROLLBACK');
    expect(client.release).toHaveBeenCalledOnce();
  });
});