import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const db = vi.hoisted(() => ({
  query: vi.fn(),
  connect: vi.fn(),
}));

vi.mock('../../src/db.js', () => ({
  pool: db,
}));

import {
  iniciarPreparacion,
  obtenerPreparacion,
  cambiarRaciones,
  buscarPreparacionPendiente,
  completarPaso,
  obtenerImagenPasoPreparacion,
  listarPreparacionesPendientes,
  pausarPreparacion,
  reanudarPreparacion,
  finalizarPreparacion,
  abandonarPreparacion,
  eliminarPreparacion,
  listarHistorialPreparaciones,
} from '../../src/services/preparaciones.service.js';

const AHORA = '2030-01-01T12:00:00.000Z';

const PREPARACION = {
  id: 12,
  usuario_id: 7,
  receta_id: 3,
  titulo: 'Tortilla',
  raciones_originales: 2,
  raciones: 4,
  estado: 'en_curso',
  paso_actual: 1,
  finalizado_en: null,
};

const INGREDIENTES = [
  {
    id: 100,
    nombre: 'Huevos',
    cantidad_original: '2.00',
    cantidad: '4.0000',
    unidad: 'ud',
  },
  {
    id: 101,
    nombre: 'Sal',
    cantidad_original: null,
    cantidad: null,
    unidad: null,
  },
];

const PASO = {
  id: 54,
  numero: 1,
  instruccion: 'Preparar ingredientes',
  temporizador_segundos: null,
  completado_en: null,
  tiene_imagen: true,
};

let client;
let respuestas;

// Cada respuesta corresponde a una consulta de datos.
// BEGIN, COMMIT y ROLLBACK se registran sin consumir respuestas.
function preparar(...resultados) {
  respuestas = [...resultados];
}

function lectura(cambios = {}) {
  return [
    [{ ...PREPARACION, ...cambios }],
    INGREDIENTES,
    [PASO],
  ];
}

function temporizador(cambios = {}) {
  return {
    paso_id: 54,
    duracion_segundos: 300,
    restantes_segundos: 90,
    estado: 'en_marcha',
    termina_en: '2030-01-01T12:01:30.000Z',
    pausado_por_preparacion: false,
    ...cambios,
  };
}

function comprobarFin(correcto = true) {
  expect(client.query).toHaveBeenLastCalledWith(
    correcto ? 'COMMIT' : 'ROLLBACK'
  );

  expect(client.query).not.toHaveBeenCalledWith(
    correcto ? 'ROLLBACK' : 'COMMIT'
  );

  expect(client.release).toHaveBeenCalledOnce();
}

async function comprobarRechazo(ejecutar, status) {
  await expect(ejecutar()).rejects.toMatchObject({ status });
  comprobarFin(false);
}

function actualizacionesTemporizador() {
  return client.query.mock.calls.filter(([sql]) =>
    /^\s*UPDATE public\.preparacion_temporizadores\b/.test(sql)
  );
}

const prepararPrueba = () => {
  vi.resetAllMocks();
  respuestas = [];

  client = {
    query: vi.fn(async sql => {
      const consulta = sql.trim();

      if (
        consulta.startsWith('BEGIN') ||
        consulta === 'COMMIT' ||
        consulta === 'ROLLBACK'
      ) {
        return { rows: [] };
      }

      if (respuestas.length === 0) {
        throw new Error(`Consulta sin respuesta preparada: ${consulta}`);
      }

      const resultado = respuestas.shift();

      if (resultado instanceof Error) throw resultado;

      return Array.isArray(resultado)
        ? { rows: structuredClone(resultado) }
        : resultado;
    }),
    release: vi.fn(),
  };

  db.connect.mockResolvedValue(client);
};
beforeEach(prepararPrueba);

const limpiar = () => {
  expect(respuestas).toHaveLength(0);
};
afterEach(limpiar);

function reiniciar() {
  limpiar();
  vi.clearAllMocks();
  prepararPrueba();
}

describe('iniciarPreparacion', () => {
  function inicio(ingredientesCopiados = 2, pasosCopiados = 1) {
    preparar(
      [{ id: 3, titulo: 'Tortilla', raciones: 2 }],
      [],
      [{ id: 12 }],
      { rows: [], rowCount: ingredientesCopiados },
      { rows: [], rowCount: pasosCopiados },
      ...(
        ingredientesCopiados === 0 || pasosCopiados === 0
          ? []
          : [
              [PREPARACION],
              [],
              [],
              INGREDIENTES,
              [PASO],
            ]
      )
    );
  }

  it('crea la preparación, copia sus datos y actualiza la biblioteca, rechaza una receta inexistente y rechaza una preparación pendiente duplicada', async () => {
    inicio();

    const resultado = await iniciarPreparacion(7, 3, 4);

    expect(resultado.id).toBe(12);
    expect(resultado.ingredientes[0].cantidad).toBe(4);
    expect(resultado.ingredientes[1].cantidad).toBeNull();
    expect(resultado.pasos[0].tiene_imagen).toBe(true);

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO public.preparaciones'),
      [7, 3, 'Tortilla', 2, 4]
    );

    expect(client.query).toHaveBeenCalledWith(
      expect.stringMatching(
        /INSERT INTO public\.preparacion_pasos[\s\S]*temporizador_segundos[\s\S]*imagen_datos/
      ),
      [12, 3]
    );

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('SELECT MIN(numero)'),
      [12]
    );

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO public.preparacion_temporizadores'),
      [12]
    );

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining('ON CONFLICT (usuario_id, receta_id)'),
      [7, 3]
    );

    comprobarFin();

    reiniciar();

    preparar([]);

    await comprobarRechazo(() => iniciarPreparacion(7, 3, 4), 404);

    reiniciar();

    preparar([{ id: 3 }], [{ id: 99 }]);

    await comprobarRechazo(() => iniciarPreparacion(7, 3, 4), 409);
  });

  it('rechaza una receta incompleta', async () => {
    for (const caso of [
      { ingredientes: 0, pasos: 1 },
      { ingredientes: 2, pasos: 0 },
    ]) {
      reiniciar();

      inicio(caso.ingredientes, caso.pasos);

      await comprobarRechazo(() => iniciarPreparacion(7, 3, 4), 409);
    }
  });

  it('traduce un conflicto de PostgreSQL', async () => {
    for (const propiedades of [
      { code: '23505', constraint: 'uq_preparaciones_pendiente' },
      { code: '40001' },
      { code: '40P01' },
    ]) {
      reiniciar();

      preparar(Object.assign(new Error('Conflicto'), propiedades));

      await comprobarRechazo(() => iniciarPreparacion(7, 3, 4), 409);
    }
  });
});

describe('obtenerPreparacion', () => {
  it('recupera una preparación con sus ingredientes y pasos', async () => {
    for (const estado of ['en_curso', 'pausada', 'finalizada', 'abandonada']) {
      reiniciar();

      preparar(...lectura({ estado }));

      const resultado = await obtenerPreparacion(7, 12);

      expect(resultado.estado).toBe(estado);
      expect(resultado.ingredientes[0].cantidad_original).toBe(2);
      expect(resultado.ingredientes[1].cantidad).toBeNull();
      expect(resultado.pasos).toEqual([PASO]);

      expect(client.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE id = $1 AND usuario_id = $2'),
        [12, 7]
      );

      expect(client.query).toHaveBeenCalledWith(
        'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'
      );

      comprobarFin();
    }
  });

  it('rechaza una preparación inexistente o ajena', async () => {
    preparar([]);

    await comprobarRechazo(() => obtenerPreparacion(7, 12), 404);
  });
});

describe('cambiarRaciones', () => {
  it('actualiza una preparación sin tocar sus temporizadores', async () => {
    for (const estado of ['en_curso', 'pausada']) {
      reiniciar();

      preparar(
        [{ estado }],
        [],
        ...lectura({ estado, raciones: 3 })
      );

      const resultado = await cambiarRaciones(7, 12, 3);

      expect(resultado.raciones).toBe(3);

      expect(client.query).toHaveBeenCalledWith(
        expect.stringContaining('SET raciones = $1'),
        [3, 12, 7]
      );

      expect(client.query).toHaveBeenCalledWith(
        expect.stringContaining('AS cantidad'),
        [12, 3, 2]
      );

      expect(actualizacionesTemporizador()).toHaveLength(0);
      comprobarFin();
    }
  });

  it('rechaza una preparación', async () => {
    for (const estado of ['finalizada', 'abandonada']) {
      reiniciar();

      preparar([{ estado }]);

      await comprobarRechazo(() => cambiarRaciones(7, 12, 3), 409);
    }
  });

  it('rechaza una preparación inexistente o ajena', async () => {
    preparar([]);

    await comprobarRechazo(() => cambiarRaciones(7, 12, 3), 404);
  });
});

describe('consultas directas', () => {
  it('', async () => {
    for (const caso of [
      {
        nombre: 'buscar pendiente existente',
        ejecutar: () => buscarPreparacionPendiente(7, 3),
        rows: [{ id: 12 }],
        esperado: { id: 12 },
        parametros: [7, 3],
      },
      {
        nombre: 'buscar pendiente inexistente',
        ejecutar: () => buscarPreparacionPendiente(7, 3),
        rows: [],
        esperado: null,
        parametros: [7, 3],
      },
      {
        nombre: 'listar pendientes',
        ejecutar: () => listarPreparacionesPendientes(7),
        rows: [{ id: 12, pasos_completados: 1 }],
        esperado: [{ id: 12, pasos_completados: 1 }],
        parametros: [7],
      },
      {
        nombre: 'listar sin pendientes',
        ejecutar: () => listarPreparacionesPendientes(7),
        rows: [],
        esperado: [],
        parametros: [7],
      },
    ]) {
      reiniciar();

      db.query.mockResolvedValue({ rows: caso.rows });

      expect(await caso.ejecutar()).toEqual(caso.esperado);

      expect(db.query).toHaveBeenCalledExactlyOnceWith(
        expect.stringMatching(
          /estado IN \('en_curso', 'pausada'\)/
        ),
        caso.parametros
      );
    }
  });

  it('recupera la imagen de un paso comprobando su propietario', async () => {
    const imagen = Buffer.from('webp');
    db.query.mockResolvedValue({ rows: [{ imagen_datos: imagen }] });

    expect(
      await obtenerImagenPasoPreparacion(7, 12, 54)
    ).toBe(imagen);

    expect(db.query).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('preparacion.usuario_id = $2'),
      [12, 7, 54]
    );
  });

  it('rechaza una imagen no disponible', async () => {
    for (const respuesta of [
      { rows: [] },
      { rows: [{ imagen_datos: null }] },
    ]) {
      reiniciar();

      db.query.mockResolvedValue(respuesta);

      await expect(
        obtenerImagenPasoPreparacion(7, 12, 54)
      ).rejects.toMatchObject({ status: 404 });
    }
  });

  it('propaga los errores de las consultas directas', async () => {
    for (const ejecutar of [
      () => buscarPreparacionPendiente(7, 3),
      () => listarPreparacionesPendientes(7),
      () => obtenerImagenPasoPreparacion(7, 12, 54),
    ]) {
      reiniciar();

      const error = new Error('BD caída');
      db.query.mockRejectedValue(error);

      await expect(ejecutar()).rejects.toBe(error);
    }
  });
});

describe('completarPaso', () => {
  function prepararCompletado({
    temporizador = null,
    siguiente = 2,
  } = {}) {
    const paso = {
      ...PASO,
      temporizador_segundos: temporizador ? 300 : null,
    };

    preparar(
      [PREPARACION],
      [paso],
      temporizador ? [temporizador] : [],
      ...(temporizador?.vencido ? [[]] : []),
      [],
      siguiente === null ? [] : [{ numero: siguiente }],
      [],
      ...lectura({ paso_actual: siguiente ?? 1 })
    );
  }

  it('completa y actualiza el paso actual', async () => {
    for (const caso of [
      { siguiente: 2 },
      { siguiente: null },
    ]) {
      reiniciar();

      prepararCompletado(caso);

      const resultado = await completarPaso(7, 12, 1);

      expect(resultado.paso_actual).toBe(caso.siguiente ?? 1);
      expect(resultado.estado).toBe('en_curso');

      expect(client.query).toHaveBeenCalledWith(
        expect.stringContaining('SET completado_en = clock_timestamp()'),
        [54]
      );

      comprobarFin();
    }
  });

  it('repetir un paso completado no vuelve a avanzar, rechaza completar un paso posterior, rechaza un paso inexistente y rechaza un paso cuyo temporizador requerido no existe', async () => {
    preparar(
      [{ ...PREPARACION, paso_actual: 2 }],
      [{ ...PASO, completado_en: AHORA }],
      ...lectura({ paso_actual: 2 })
    );

    await completarPaso(7, 12, 1);

    expect(
      client.query.mock.calls.some(([sql]) =>
        /^\s*UPDATE /.test(sql)
      )
    ).toBe(false);

    comprobarFin();

    reiniciar();

    preparar([PREPARACION], [{ ...PASO, numero: 2 }]);

    await comprobarRechazo(() => completarPaso(7, 12, 2), 409);

    reiniciar();

    preparar([PREPARACION], []);

    await comprobarRechazo(() => completarPaso(7, 12, 99), 404);

    reiniciar();

    preparar(
      [PREPARACION],
      [{ ...PASO, temporizador_segundos: 300 }],
      []
    );

    await comprobarRechazo(() => completarPaso(7, 12, 1), 409);
  });

  it('rechaza un temporizador que no ha terminado', async () => {
    for (const estado of ['listo', 'pausado', 'en_marcha']) {
      reiniciar();

      preparar(
        [PREPARACION],
        [{ ...PASO, temporizador_segundos: 300 }],
        [{ estado, vencido: false }]
      );

      await comprobarRechazo(() => completarPaso(7, 12, 1), 409);
    }
  });

  it('acepta un temporizador terminado', async () => {
    for (const temporizador of [
      { estado: 'finalizado', vencido: false },
      { estado: 'en_marcha', vencido: true },
    ]) {
      reiniciar();

      prepararCompletado({ temporizador });

      await completarPaso(7, 12, 1);

      expect(actualizacionesTemporizador()).toHaveLength(
        temporizador.vencido ? 1 : 0
      );

      comprobarFin();
    }
  });

  it('rechaza completar una preparación', async () => {
    for (const estado of ['pausada', 'finalizada', 'abandonada']) {
      reiniciar();

      preparar([{ ...PREPARACION, estado }]);

      await comprobarRechazo(() => completarPaso(7, 12, 1), 409);
    }
  });
});

describe('pausar y reanudar', () => {
  it('pausa solo las cuentas en marcha y conserva el progreso', async () => {
    preparar(
      [PREPARACION],
      [
        temporizador(),
        temporizador({
          paso_id: 55,
          estado: 'pausado',
          termina_en: null,
        }),
        temporizador({ paso_id: 56, estado: 'listo' }),
        temporizador({ paso_id: 57, estado: 'finalizado' }),
      ],
      [{ ahora: AHORA }],
      [],
      [],
      ...lectura({ estado: 'pausada' })
    );

    const resultado = await pausarPreparacion(7, 12);

    expect(resultado.estado).toBe('pausada');
    expect(resultado.paso_actual).toBe(1);

    expect(actualizacionesTemporizador()).toHaveLength(1);
    expect(actualizacionesTemporizador()[0][1]).toEqual([
      54, 90, 'pausado', true,
    ]);

    comprobarFin();
  });

  it('calcula correctamente el tiempo al pausar', async () => {
    for (const caso of [
      { fin: '2030-01-01T12:00:01.200Z', restantes: 2 },
      { fin: '2030-01-01T11:59:00.000Z', restantes: 0 },
    ]) {
      reiniciar();

      preparar(
        [PREPARACION],
        [temporizador({ termina_en: caso.fin })],
        [{ ahora: AHORA }],
        [],
        [],
        ...lectura({ estado: 'pausada' })
      );

      await pausarPreparacion(7, 12);

      expect(actualizacionesTemporizador()[0][1]).toEqual([
        54,
        caso.restantes,
        caso.restantes === 0 ? 'finalizado' : 'pausado',
        caso.restantes > 0,
      ]);

      comprobarFin();
    }
  });

  it('reanuda solo las cuentas pausadas por la preparación', async () => {
    preparar(
      [{ ...PREPARACION, estado: 'pausada' }],
      [
        temporizador({
          estado: 'pausado',
          termina_en: null,
          pausado_por_preparacion: true,
        }),
        temporizador({
          paso_id: 55,
          estado: 'pausado',
          termina_en: null,
          pausado_por_preparacion: false,
        }),
      ],
      [{ ahora: AHORA }],
      [],
      [],
      ...lectura()
    );

    const resultado = await reanudarPreparacion(7, 12);

    expect(resultado.estado).toBe('en_curso');
    expect(actualizacionesTemporizador()).toHaveLength(1);

    const [pasoId, fecha] = actualizacionesTemporizador()[0][1];

    expect(pasoId).toBe(54);
    expect(fecha.toISOString()).toBe('2030-01-01T12:01:30.000Z');

    comprobarFin();
  });

  it('repetir la operación en estado no cambia las cuentas', async () => {
    for (const caso of [
      { estado: 'pausada', ejecutar: pausarPreparacion },
      { estado: 'en_curso', ejecutar: reanudarPreparacion },
    ]) {
      reiniciar();

      preparar(
        [{ ...PREPARACION, estado: caso.estado }],
        ...lectura({ estado: caso.estado })
      );

      await caso.ejecutar(7, 12);

      expect(actualizacionesTemporizador()).toHaveLength(0);
      comprobarFin();
    }
  });
});

describe.each([
  ['raciones', () => cambiarRaciones(7, 12, 3)],
  ['completar', () => completarPaso(7, 12, 1)],
  ['pausar', () => pausarPreparacion(7, 12)],
  ['reanudar', () => reanudarPreparacion(7, 12)],
])('%s: restricciones comunes', (_nombre, ejecutar) => {
  it('rechaza una preparación inexistente o ajena', async () => {
    preparar([]);

    await comprobarRechazo(ejecutar, 404);
  });

  it('rechaza una preparación', async () => {
    for (const estado of ['finalizada', 'abandonada']) {
      reiniciar();

      preparar([{ ...PREPARACION, estado }]);

      await comprobarRechazo(ejecutar, 409);
    }
  });
});

describe('errores de transacción', () => {
  it('hace rollback y libera la conexión si falla una consulta', async () => {
    for (const ejecutar of [
      () => iniciarPreparacion(7, 3, 4),
      () => obtenerPreparacion(7, 12),
      () => cambiarRaciones(7, 12, 3),
      () => completarPaso(7, 12, 1),
      () => pausarPreparacion(7, 12),
      () => reanudarPreparacion(7, 12),
    ]) {
      reiniciar();

      const error = new Error('Fallo de PostgreSQL');
      preparar(error);

      await expect(ejecutar()).rejects.toBe(error);

      comprobarFin(false);
    }
  });

  it('hace rollback si falla la preparación después de modificar su cuenta', async () => {
    const error = new Error('No se pudo actualizar la preparación');

    preparar(
      [PREPARACION],
      [temporizador()],
      [{ ahora: AHORA }],
      [],
      error
    );

    await expect(
      pausarPreparacion(7, 12)
    ).rejects.toBe(error);

    expect(actualizacionesTemporizador()).toHaveLength(1);
    comprobarFin(false);
  });
});

describe('cerrar, eliminar y consultar el historial', () => {
  const PASO_HECHO = { id: 54, completado_en: AHORA };
  const consultas = patron => client.query.mock.calls.filter(([sql]) => patron.test(sql));

  it('rechaza', async () => {
    for (const { ejecutar, respuestas, status } of [
      { caso: 'cerrar una preparación inexistente', ejecutar: () => abandonarPreparacion(7, 12), respuestas: [[]], status: 404 },
      { caso: 'abandonar una preparación finalizada', ejecutar: () => abandonarPreparacion(7, 12), respuestas: [[{ estado: 'finalizada', receta_id: 3 }]], status: 409 },
      { caso: 'finalizar con pasos pendientes', ejecutar: () => finalizarPreparacion(7, 12), respuestas: [[PREPARACION], [{ id: 54, completado_en: null }]], status: 409 },
      { caso: 'finalizar con temporizadores activos', ejecutar: () => finalizarPreparacion(7, 12), respuestas: [[PREPARACION], [PASO_HECHO], [temporizador()]], status: 409 },
      { caso: 'eliminar una preparación inexistente', ejecutar: () => eliminarPreparacion(7, 12), respuestas: [[]], status: 404 },
      { caso: 'eliminar una preparación en curso', ejecutar: () => eliminarPreparacion(7, 12), respuestas: [[PREPARACION]], status: 409 },
    ]) {
      reiniciar();

      preparar(...respuestas);

      await comprobarRechazo(ejecutar, status);
    }
  });

  it('', async () => {
    for (const { ejecutar, respuestas, comprobar } of [
      {
        caso: 'finaliza y marca la receta como finalizada en la biblioteca',
        ejecutar: () => finalizarPreparacion(7, 12),
        respuestas: [[PREPARACION], [PASO_HECHO], [temporizador({ estado: 'finalizado' })], [{ ahora: AHORA }], [], [], ...lectura({ estado: 'finalizada' })],
        comprobar: resultado => {
          expect(resultado.estado).toBe('finalizada');
          expect(consultas(/INSERT INTO public\.recetas_guardadas/)[0][1]).toEqual([7, 3]);
        },
      },
      {
        caso: 'abandona, pausa las cuentas activas y devuelve la receta a pendiente',
        ejecutar: () => abandonarPreparacion(7, 12),
        respuestas: [
          [{ ...PREPARACION, estado: 'pausada' }],
          [temporizador(), temporizador({ paso_id: 55, estado: 'pausado', termina_en: null }), temporizador({ paso_id: 56, estado: 'listo' })],
          [{ ahora: AHORA }], [], [], [], [], ...lectura({ estado: 'abandonada' }),
        ],
        comprobar: resultado => {
          expect(resultado.estado).toBe('abandonada');
          expect(actualizacionesTemporizador().map(([, valores]) => valores)).toEqual([[54, 'pausado', 90], [55, 'pausado', 90]]);
          expect(consultas(/UPDATE public\.recetas_guardadas/)).toHaveLength(1);
        },
      },
      {
        caso: 'repetir el cierre no modifica nada',
        ejecutar: () => abandonarPreparacion(7, 12),
        respuestas: [[{ estado: 'abandonada', receta_id: null }], ...lectura({ estado: 'abandonada' })],
        comprobar: () => expect(consultas(/^\s*UPDATE/)).toHaveLength(0),
      },
      {
        caso: 'elimina una preparación cerrada',
        ejecutar: () => eliminarPreparacion(7, 12),
        respuestas: [[{ estado: 'finalizada' }], []],
        comprobar: () => expect(consultas(/DELETE FROM public\.preparaciones/)[0][1]).toEqual([12, 7]),
      },
      {
        caso: 'lista el historial paginado',
        ejecutar: () => listarHistorialPreparaciones(7, 2),
        respuestas: [[{ total: '11' }], [{ id: 1 }]],
        comprobar: resultado => expect(resultado).toEqual({ preparaciones: [{ id: 1 }], total: 11, pagina: 2, limite: 10 }),
      },
    ]) {
      reiniciar();

      preparar(...respuestas);

      comprobar(await ejecutar());
      comprobarFin();
    }
  });

  it('rechaza una página de historial inválida sin abrir conexión', async () => {
    await expect(listarHistorialPreparaciones(7, 0)).rejects.toMatchObject({ status: 400 });
    expect(db.connect).not.toHaveBeenCalled();
  });
});
