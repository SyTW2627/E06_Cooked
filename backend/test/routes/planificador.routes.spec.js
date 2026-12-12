import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  obtenerMenuSemana: vi.fn(),
  validarFechaInicio: vi.fn(),
  guardarMenuSemana: vi.fn(),
  obtenerPropuestas: vi.fn(),
  generarListaCompra: vi.fn(),
  obtenerListaCompra: vi.fn(),
  actualizarItemLista: vi.fn(),
  eliminarItemLista: vi.fn(),
  completarPlato: vi.fn(),
  completarSemana: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => {
    const router = {};

    for (const metodo of ['get', 'post', 'patch', 'put', 'delete']) {
      router[metodo] = (ruta, ...handlers) => {
        simulados.rutas.set(
          `${metodo} ${ruta}`,
          handlers.at(-1)
        );
      };
    }

    return router;
  },
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: vi.fn(),
}));

vi.mock('../../src/services/planificador.services.js', () => ({
  obtenerMenuSemana: simulados.obtenerMenuSemana,
  validarFechaInicio: simulados.validarFechaInicio,
  guardarMenuSemana: simulados.guardarMenuSemana,
  obtenerPropuestas: simulados.obtenerPropuestas,
  generarListaCompra: simulados.generarListaCompra,
  obtenerListaCompra: simulados.obtenerListaCompra,
  actualizarItemLista: simulados.actualizarItemLista,
  eliminarItemLista: simulados.eliminarItemLista,
  completarPlato: simulados.completarPlato,
  completarSemana: simulados.completarSemana,
}));

await import('../../src/routes/planificador.routes.js');

const USUARIO = 7;
const FECHA = '2026-12-07';
const ERROR_FECHA = 'La fecha debe tener formato AAAA-MM-DD y ser un lunes.';

let req;
let res;
let next;

const preparar = () => {
  vi.resetAllMocks();

  simulados.validarFechaInicio.mockReturnValue(true);

  req = {
    usuario: { id: USUARIO },
    params: { fechaInicio: FECHA },
    query: {},
    body: {},
  };

  res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };

  next = vi.fn();
};
beforeEach(preparar);

function reiniciar() {
  vi.clearAllMocks();
  preparar();
}

const llamar = (ruta) => simulados.rutas.get(ruta)(req, res, next);

describe('GET /propuestas', () => {
  const ejecutar = () => llamar('get /propuestas');

  it('usa los valores por defecto, convierte los parámetros recibidos, acepta los valores máximos permitidos y rechaza parámetros no permitidos', async () => {
    simulados.obtenerPropuestas.mockResolvedValue([{ id: 1 }]);

    await ejecutar();

    expect(simulados.obtenerPropuestas).toHaveBeenCalledExactlyOnceWith(USUARIO, {
      limite: 3,
      excluir: [],
      priorizarDespensa: true,
      personas: undefined,
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ propuestas: [{ id: 1 }] });
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    simulados.obtenerPropuestas.mockResolvedValue([]);
    req.query = {
      limite: '5',
      personas: '4',
      excluir: '1,2,3',
      priorizar_despensa: 'false',
    };

    await ejecutar();

    expect(simulados.obtenerPropuestas).toHaveBeenCalledExactlyOnceWith(USUARIO, {
      limite: 5,
      excluir: [1, 2, 3],
      priorizarDespensa: false,
      personas: 4,
    });

    reiniciar();

    simulados.obtenerPropuestas.mockResolvedValue([]);
    req.query = {
      limite: '14',
      personas: '20',
      excluir: Array.from({ length: 14 }, (_, i) => i + 1).join(','),
    };

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(200);

    reiniciar();

    req.query = { otro: '1' };

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Los parámetros permitidos son limite, personas, excluir y priorizar_despensa.',
    });
    expect(simulados.obtenerPropuestas).not.toHaveBeenCalled();
  });

  it('rechaza el límite', async () => {
    for (const limite of ['abc', '0', '-1', '1.5', '15', '99999999999999999999']) {
      reiniciar();

      req.query = { limite };

      await ejecutar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'El límite debe ser un entero entre 1 y 14.',
      });
      expect(simulados.obtenerPropuestas).not.toHaveBeenCalled();
    }
  });

  it('rechaza un límite repetido en la URL', async () => {
    req.query = { limite: ['1', '2'] };

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.obtenerPropuestas).not.toHaveBeenCalled();
  });

  it('rechaza las personas', async () => {
    for (const personas of ['abc', '0', '21', '1.5']) {
      reiniciar();

      req.query = { personas };

      await ejecutar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Las personas deben ser un entero entre 1 y 20.',
      });
      expect(simulados.obtenerPropuestas).not.toHaveBeenCalled();
    }
  });

  it('rechaza excluir ""', async () => {
    for (const excluir of ['a,b', '1,,2', '0,1', '']) {
      reiniciar();

      req.query = { excluir };

      await ejecutar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'excluir debe ser una lista de ids separados por comas.',
      });
      expect(simulados.obtenerPropuestas).not.toHaveBeenCalled();
    }
  });

  it('rechaza más de 14 ids en excluir, rechaza priorizar_despensa si no es true o false y envía los errores inesperados al gestor de errores', async () => {
    req.query = { excluir: Array.from({ length: 15 }, (_, i) => i + 1).join(',') };

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.obtenerPropuestas).not.toHaveBeenCalled();

    reiniciar();

    req.query = { priorizar_despensa: 'si' };

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'priorizar_despensa debe ser true o false.',
    });
    expect(simulados.obtenerPropuestas).not.toHaveBeenCalled();

    reiniciar();

    {
      const error = new Error('Fallo de base de datos');
      simulados.obtenerPropuestas.mockRejectedValue(error);

      await ejecutar();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    }
  });
});

describe('GET /:fechaInicio', () => {
  const ejecutar = () => llamar('get /:fechaInicio');

  it('devuelve el menú de la semana del usuario autenticado, rechaza una fecha que no es un lunes válido y envía los errores inesperados al gestor de errores', async () => {
    const menu = { fecha_inicio: FECHA, num_personas: 2, platos: [] };
    simulados.obtenerMenuSemana.mockResolvedValue(menu);

    await ejecutar();

    expect(simulados.validarFechaInicio).toHaveBeenCalledWith(FECHA);
    expect(simulados.obtenerMenuSemana).toHaveBeenCalledExactlyOnceWith(USUARIO, FECHA);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ menu });

    reiniciar();

    simulados.validarFechaInicio.mockReturnValue(false);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: ERROR_FECHA });
    expect(simulados.obtenerMenuSemana).not.toHaveBeenCalled();

    reiniciar();

    {
      const error = new Error('Fallo de base de datos');
      simulados.obtenerMenuSemana.mockRejectedValue(error);

      await ejecutar();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
    }
  });
});

describe('PUT /:fechaInicio', () => {
  const ejecutar = () => llamar('put /:fechaInicio');

  const platosValidos = [
    { dia: 1, franja: 'comida', receta_id: 5 },
    { dia: 1, franja: 'cena', receta_id: 6 },
  ];

  const prepararPrueba = () => {
    req.body = { num_personas: 2, platos: platosValidos };
  };
  beforeEach(prepararPrueba);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
    prepararPrueba();
  }

  it('guarda el menú y lo devuelve, permite guardar un menú sin platos, permite la misma receta en huecos distintos y rechaza una fecha que no es un lunes válido', async () => {
    const menu = { fecha_inicio: FECHA, num_personas: 2, platos: [] };
    simulados.guardarMenuSemana.mockResolvedValue(menu);

    await ejecutar();

    expect(simulados.guardarMenuSemana).toHaveBeenCalledExactlyOnceWith(
      USUARIO,
      FECHA,
      2,
      platosValidos
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ menu });

    reiniciar();

    simulados.guardarMenuSemana.mockResolvedValue({ platos: [] });
    req.body = { num_personas: 1, platos: [] };

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(200);

    reiniciar();

    simulados.guardarMenuSemana.mockResolvedValue({ platos: [] });
    req.body.platos = [
      { dia: 1, franja: 'comida', receta_id: 5 },
      { dia: 2, franja: 'comida', receta_id: 5 },
    ];

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(200);

    reiniciar();

    simulados.validarFechaInicio.mockReturnValue(false);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: ERROR_FECHA });
    expect(simulados.guardarMenuSemana).not.toHaveBeenCalled();
  });

  it('rechaza num_personas =', async () => {
    for (const numPersonas of [0, -1, 1.5, '2', null, undefined]) {
      reiniciar();

      req.body.num_personas = numPersonas;

      await ejecutar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'El número de personas debe de ser al menos 1',
      });
      expect(simulados.guardarMenuSemana).not.toHaveBeenCalled();
    }
  });

  it('rechaza platos que no son un array', async () => {
    req.body.platos = 'comida';

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Los platos deben enviarse en un array.',
    });
    expect(simulados.guardarMenuSemana).not.toHaveBeenCalled();
  });

  it('rechaza el plato', async () => {
    for (const plato of [
      { dia: 0, franja: 'comida', receta_id: 1 },
      { dia: 8, franja: 'comida', receta_id: 1 },
      { dia: 1.5, franja: 'comida', receta_id: 1 },
      { dia: '1', franja: 'comida', receta_id: 1 },
      { dia: 1, franja: 'desayuno', receta_id: 1 },
      { dia: 1, franja: 'comida', receta_id: 0 },
      { dia: 1, franja: 'comida', receta_id: '1' },
      { dia: 1, franja: 'comida' },
    ]) {
      reiniciar();

      req.body.platos = [plato];

      await ejecutar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Uno o varios platos no son válidos',
      });
      expect(simulados.guardarMenuSemana).not.toHaveBeenCalled();
    }
  });

  it('rechaza dos recetas en el mismo día y franja y envía los errores inesperados al gestor de errores', async () => {
    req.body.platos = [
      { dia: 1, franja: 'comida', receta_id: 5 },
      { dia: 1, franja: 'comida', receta_id: 6 },
    ];

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'No puede haber dos recetas en el mismo día y franja',
    });
    expect(simulados.guardarMenuSemana).not.toHaveBeenCalled();

    reiniciar();

    {
      const error = new Error('Fallo de base de datos');
      simulados.guardarMenuSemana.mockRejectedValue(error);

      await ejecutar();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
    }
  });
});

describe('POST /:fechaInicio/lista', () => {
  const ejecutar = () => llamar('post /:fechaInicio/lista');

  it('usa la despensa por defecto, usa la despensa por defecto si la petición no tiene cuerpo, respeta usar_despensa = false y rechaza una fecha que no es un lunes válido', async () => {
    const lista = { fecha_inicio: FECHA, items: [] };
    simulados.generarListaCompra.mockResolvedValue(lista);

    await ejecutar();

    expect(simulados.generarListaCompra).toHaveBeenCalledExactlyOnceWith(
      USUARIO,
      FECHA,
      true
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ lista });

    reiniciar();

    simulados.generarListaCompra.mockResolvedValue({ items: [] });
    req.body = undefined;

    await ejecutar();

    expect(simulados.generarListaCompra).toHaveBeenCalledWith(USUARIO, FECHA, true);

    reiniciar();

    simulados.generarListaCompra.mockResolvedValue({ items: [] });
    req.body = { usar_despensa: false };

    await ejecutar();

    expect(simulados.generarListaCompra).toHaveBeenCalledWith(USUARIO, FECHA, false);

    reiniciar();

    simulados.validarFechaInicio.mockReturnValue(false);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: ERROR_FECHA });
    expect(simulados.generarListaCompra).not.toHaveBeenCalled();
  });

  it('rechaza usar_despensa =', async () => {
    for (const valor of ['si', 'true', 1]) {
      reiniciar();

      req.body = { usar_despensa: valor };

      await ejecutar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'usar_despensa debe ser true o false.',
      });
      expect(simulados.generarListaCompra).not.toHaveBeenCalled();
    }
  });

  it('devuelve 404 si la semana no tiene menú guardado y envía los errores inesperados al gestor de errores', async () => {
    simulados.generarListaCompra.mockResolvedValue(null);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Guarda el menú de esta semana antes de generar la lista.',
    });

    reiniciar();

    {
      const error = new Error('Fallo de base de datos');
      simulados.generarListaCompra.mockRejectedValue(error);

      await ejecutar();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
    }
  });
});

describe('GET /:fechaInicio/lista', () => {
  const ejecutar = () => llamar('get /:fechaInicio/lista');

  it('devuelve la lista guardada, rechaza una fecha que no es un lunes válido y envía los errores inesperados al gestor de errores', async () => {
    const lista = { fecha_inicio: FECHA, items: [{ id: 1 }] };
    simulados.obtenerListaCompra.mockResolvedValue(lista);

    await ejecutar();

    expect(simulados.obtenerListaCompra).toHaveBeenCalledExactlyOnceWith(USUARIO, FECHA);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ lista });

    reiniciar();

    simulados.validarFechaInicio.mockReturnValue(false);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: ERROR_FECHA });
    expect(simulados.obtenerListaCompra).not.toHaveBeenCalled();

    reiniciar();

    {
      const error = new Error('Fallo de base de datos');
      simulados.obtenerListaCompra.mockRejectedValue(error);

      await ejecutar();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
    }
  });
});

describe('PATCH /:fechaInicio/lista/:itemId', () => {
  const ejecutar = () => llamar('patch /:fechaInicio/lista/:itemId');

  const preparar2 = () => {
    req.params = { fechaInicio: FECHA, itemId: '5' };
    req.body = { comprado: true };
  };
  beforeEach(preparar2);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
    preparar2();
  }

  it('marca una línea como comprada, cambia la cantidad de una línea, acepta comprado y cantidad a la vez, acepta el identificador máximo y rechaza una fecha que no es un lunes válido', async () => {
    const lista = { fecha_inicio: FECHA, items: [] };
    simulados.actualizarItemLista.mockResolvedValue(lista);

    await ejecutar();

    expect(simulados.actualizarItemLista).toHaveBeenCalledExactlyOnceWith(
      USUARIO,
      FECHA,
      5,
      { comprado: true }
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ lista });

    reiniciar();

    simulados.actualizarItemLista.mockResolvedValue({ items: [] });
    req.body = { cantidad: 2.5 };

    await ejecutar();

    expect(simulados.actualizarItemLista).toHaveBeenCalledWith(
      USUARIO,
      FECHA,
      5,
      { cantidad: 2.5 }
    );

    reiniciar();

    simulados.actualizarItemLista.mockResolvedValue({ items: [] });
    req.body = { comprado: false, cantidad: 3 };

    await ejecutar();

    expect(simulados.actualizarItemLista).toHaveBeenCalledWith(
      USUARIO,
      FECHA,
      5,
      { comprado: false, cantidad: 3 }
    );

    reiniciar();

    simulados.actualizarItemLista.mockResolvedValue({ items: [] });
    req.params.itemId = '2147483647';

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(200);
    expect(simulados.actualizarItemLista).toHaveBeenCalledWith(
      USUARIO,
      FECHA,
      2147483647,
      { comprado: true }
    );

    reiniciar();

    simulados.validarFechaInicio.mockReturnValue(false);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: ERROR_FECHA });
    expect(simulados.actualizarItemLista).not.toHaveBeenCalled();
  });

  it('rechaza el identificador', async () => {
    for (const itemId of ['abc', '0', '-1', '1.5', '2147483648']) {
      reiniciar();

      req.params.itemId = itemId;

      await ejecutar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Identificador de línea no válido.',
      });
      expect(simulados.actualizarItemLista).not.toHaveBeenCalled();
    }
  });

  it('rechaza un cuerpo vacío', async () => {
    for (const cuerpo of [{}, undefined]) {
      reiniciar();

      req.body = cuerpo;

      await ejecutar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Envía comprado o cantidad.' });
      expect(simulados.actualizarItemLista).not.toHaveBeenCalled();
    }
  });

  it('rechaza campos desconocidos', async () => {
    req.body = { comprado: true, nombre: 'Harina' };

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Envía comprado o cantidad.' });
    expect(simulados.actualizarItemLista).not.toHaveBeenCalled();
  });

  it('rechaza comprado =', async () => {
    for (const comprado of ['true', 1, null]) {
      reiniciar();

      req.body = { comprado };

      await ejecutar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'comprado debe ser true o false.',
      });
      expect(simulados.actualizarItemLista).not.toHaveBeenCalled();
    }
  });

  it('rechaza cantidad =', async () => {
    for (const cantidad of [0, -1, '3', null, NaN, Infinity, 100000000]) {
      reiniciar();

      req.body = { cantidad };

      await ejecutar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'La cantidad debe ser un número mayor que 0.',
      });
      expect(simulados.actualizarItemLista).not.toHaveBeenCalled();
    }
  });

  it('devuelve 404 si la línea no existe, devuelve 400 si la línea no admite cantidad y envía los errores inesperados al gestor de errores', async () => {
    simulados.actualizarItemLista.mockResolvedValue(null);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'No se ha encontrado esa línea.' });

    reiniciar();

    simulados.actualizarItemLista.mockRejectedValue({ code: '23514' });
    req.body = { cantidad: 2 };

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Esa línea no admite cantidad.' });
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    {
      const error = new Error('Fallo de base de datos');
      simulados.actualizarItemLista.mockRejectedValue(error);

      await ejecutar();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
    }
  });
});

describe('DELETE /:fechaInicio/lista/:itemId', () => {
  const ejecutar = () => llamar('delete /:fechaInicio/lista/:itemId');

  const preparar3 = () => {
    req.params = { fechaInicio: FECHA, itemId: '5' };
  };
  beforeEach(preparar3);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
    preparar3();
  }

  it('elimina la línea y devuelve la lista y rechaza una fecha que no es un lunes válido', async () => {
    const lista = { fecha_inicio: FECHA, items: [] };
    simulados.eliminarItemLista.mockResolvedValue(lista);

    await ejecutar();

    expect(simulados.eliminarItemLista).toHaveBeenCalledExactlyOnceWith(USUARIO, FECHA, 5);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ lista });

    reiniciar();

    simulados.validarFechaInicio.mockReturnValue(false);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: ERROR_FECHA });
    expect(simulados.eliminarItemLista).not.toHaveBeenCalled();
  });

  it('rechaza el identificador', async () => {
    for (const itemId of ['abc', '0', '1.5', '2147483648']) {
      reiniciar();

      req.params.itemId = itemId;

      await ejecutar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        error: 'Identificador de línea no válido.',
      });
      expect(simulados.eliminarItemLista).not.toHaveBeenCalled();
    }
  });

  it('devuelve 404 si la línea no existe y envía los errores inesperados al gestor de errores', async () => {
    simulados.eliminarItemLista.mockResolvedValue(null);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'No se ha encontrado esa línea.' });

    reiniciar();

    {
      const error = new Error('Fallo de base de datos');
      simulados.eliminarItemLista.mockRejectedValue(error);

      await ejecutar();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
    }
  });
});

describe('POST /:fechaInicio/platos/:dia/:franja/completar', () => {
  const ejecutar = () => llamar('post /:fechaInicio/platos/:dia/:franja/completar');

  const preparar4 = () => {
    req.params = { fechaInicio: FECHA, dia: '2', franja: 'comida' };
  };
  beforeEach(preparar4);

  function reiniciar() {
    vi.clearAllMocks();
    preparar();
    preparar4();
  }

  it('completa el plato y devuelve el resultado, acepta la franja cena y rechaza una fecha que no es un lunes válido', async () => {
    const resultado = {
      menu: { platos: [] },
      despensa: { actualizados: 1, agotados: 0 },
    };
    simulados.completarPlato.mockResolvedValue(resultado);

    await ejecutar();

    expect(simulados.completarPlato).toHaveBeenCalledExactlyOnceWith(
      USUARIO,
      FECHA,
      2,
      'comida'
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(resultado);

    reiniciar();

    simulados.completarPlato.mockResolvedValue({});
    req.params = { fechaInicio: FECHA, dia: '7', franja: 'cena' };

    await ejecutar();

    expect(simulados.completarPlato).toHaveBeenCalledWith(USUARIO, FECHA, 7, 'cena');

    reiniciar();

    simulados.validarFechaInicio.mockReturnValue(false);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: ERROR_FECHA });
    expect(simulados.completarPlato).not.toHaveBeenCalled();
  });

  it('rechaza el día', async () => {
    for (const dia of ['0', '8', 'a', '10']) {
      reiniciar();

      req.params.dia = dia;

      await ejecutar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'Día o franja no válidos.' });
      expect(simulados.completarPlato).not.toHaveBeenCalled();
    }
  });

  it('rechaza una franja no válida, devuelve 404 si el plato no existe y envía los errores inesperados al gestor de errores', async () => {
    req.params.franja = 'desayuno';

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'Día o franja no válidos.' });
    expect(simulados.completarPlato).not.toHaveBeenCalled();

    reiniciar();

    simulados.completarPlato.mockResolvedValue(null);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: 'No se ha encontrado ese plato. Guarda el menú antes de completarlo.',
    });

    reiniciar();

    {
      const error = new Error('Fallo de base de datos');
      simulados.completarPlato.mockRejectedValue(error);

      await ejecutar();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
    }
  });
});

describe('POST /:fechaInicio/completar', () => {
  const ejecutar = () => llamar('post /:fechaInicio/completar');

  it('completa la semana y devuelve el resultado, rechaza una fecha que no es un lunes válido, devuelve 404 si la semana no tiene menú guardado y envía los errores inesperados al gestor de errores', async () => {
    const resultado = {
      menu: { platos: [] },
      despensa: { actualizados: 2, agotados: 1 },
    };
    simulados.completarSemana.mockResolvedValue(resultado);

    await ejecutar();

    expect(simulados.completarSemana).toHaveBeenCalledExactlyOnceWith(USUARIO, FECHA);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(resultado);

    reiniciar();

    simulados.validarFechaInicio.mockReturnValue(false);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: ERROR_FECHA });
    expect(simulados.completarSemana).not.toHaveBeenCalled();

    reiniciar();

    simulados.completarSemana.mockResolvedValue(null);

    await ejecutar();

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Guarda el menú de esta semana antes de completarlo.',
    });

    reiniciar();

    {
      const error = new Error('Fallo de base de datos');
      simulados.completarSemana.mockRejectedValue(error);

      await ejecutar();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
    }
  });
});