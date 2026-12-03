import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  requerirAutenticacion: vi.fn(),
  recetasQueAprovechanDespensa: vi.fn(),
  calcularDisponibilidad: vi.fn(),
  listarDespensa: vi.fn(),
  anadirIngrediente: vi.fn(),
  actualizarIngrediente: vi.fn(),
  quitarIngrediente: vi.fn(),
  anadirALaCompra: vi.fn(),
  validarFechaInicio: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => {
    const router = {};
    for (const metodo of ['get', 'post', 'patch', 'put', 'delete']) {
      router[metodo] = (ruta, ...handlers) => {
        simulados.rutas.set(`${metodo} ${ruta}`, handlers);
        return router;
      };
    }
    return router;
  },
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: simulados.requerirAutenticacion,
}));

vi.mock('../../src/services/disponibilidad.service.js', () => ({
  recetasQueAprovechanDespensa: simulados.recetasQueAprovechanDespensa,
  calcularDisponibilidad: simulados.calcularDisponibilidad,
}));

vi.mock('../../src/services/despensa.service.js', () => ({
  listarDespensa: simulados.listarDespensa,
  anadirIngrediente: simulados.anadirIngrediente,
  actualizarIngrediente: simulados.actualizarIngrediente,
  quitarIngrediente: simulados.quitarIngrediente,
  anadirALaCompra: simulados.anadirALaCompra,
}));

vi.mock('../../src/services/planificador.services.js', () => ({
  validarFechaInicio: simulados.validarFechaInicio,
}));

await import('../../src/routes/despensa.routes.js');

let req;
let res;
let next;

beforeEach(() => {
  vi.resetAllMocks();
  req = { usuario: { id: '7' }, query: {}, params: {}, body: {} };
  res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis(), end: vi.fn().mockReturnThis() };
  next = vi.fn();
  simulados.recetasQueAprovechanDespensa.mockResolvedValue([]);
});

async function ejecutar(clave = 'get /recetas') {
  await simulados.rutas.get(clave).at(-1)(req, res, next);
}

describe('GET /api/despensa/recetas', () => {
  it('está protegida con el middleware de autenticación', () => {
    expect(simulados.rutas.get('get /recetas')).toEqual([simulados.requerirAutenticacion, expect.any(Function)]);
  });

  it('sin raciones: el servicio recibe el id del usuario como número y raciones undefined', async () => {
    simulados.recetasQueAprovechanDespensa.mockResolvedValue([{ id: 2 }]);

    await ejecutar();

    expect(simulados.recetasQueAprovechanDespensa).toHaveBeenCalledExactlyOnceWith(7, { raciones: undefined });
    expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ items: [{ id: 2 }] });
  });

  it('con raciones=2: el servicio recibe el número 2', async () => {
    req.query = { raciones: '2' };

    await ejecutar();

    expect(simulados.recetasQueAprovechanDespensa).toHaveBeenCalledExactlyOnceWith(7, { raciones: 2 });
  });

  it.each(['0', '101', '2.5', 'abc', '02', ['1', '2']])('raciones=%j da 400', async (raciones) => {
    req.query = { raciones };

    await ejecutar();

    expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ error: 'raciones debe ser un entero entre 1 y 100.' });
    expect(simulados.recetasQueAprovechanDespensa).not.toHaveBeenCalled();
  });

  it('un error del servicio pasa a next', async () => {
    const error = new Error('BD caída');
    simulados.recetasQueAprovechanDespensa.mockRejectedValue(error);

    await ejecutar();

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
  });
});

const arroz = { ingredienteId: 20, nombre: 'arroz', cantidad: 250, unidad: 'g' };

describe('CRUD de /api/despensa', () => {
  it.each(['get /', 'post /', 'patch /:ingredienteId', 'delete /:ingredienteId'])(
    '%s está protegida con el middleware de autenticación',
    (clave) => {
      expect(simulados.rutas.get(clave)).toEqual([simulados.requerirAutenticacion, expect.any(Function)]);
    }
  );

  it('GET / devuelve mi despensa; el servicio recibe el id del usuario como número', async () => {
    simulados.listarDespensa.mockResolvedValue([arroz]);

    await ejecutar('get /');

    expect(simulados.listarDespensa).toHaveBeenCalledExactlyOnceWith(7);
    expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ items: [arroz] });
  });

  it('POST / añade el ingrediente con la unidad normalizada y responde 201', async () => {
    simulados.anadirIngrediente.mockResolvedValue(arroz);
    req.body = { ingredienteId: 20, cantidad: 250, unidad: ' G ' };

    await ejecutar('post /');

    expect(simulados.anadirIngrediente).toHaveBeenCalledExactlyOnceWith(7, { ingredienteId: 20, cantidad: 250, unidad: 'g' });
    expect(res.status).toHaveBeenCalledExactlyOnceWith(201);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ ingrediente: arroz });
  });

  it('POST / sin cantidad ni unidad ("tengo sal") guarda las dos a null', async () => {
    simulados.anadirIngrediente.mockResolvedValue({ ingredienteId: 50, nombre: 'sal', cantidad: null, unidad: null });
    req.body = { ingredienteId: 50 };

    await ejecutar('post /');

    expect(simulados.anadirIngrediente).toHaveBeenCalledExactlyOnceWith(7, { ingredienteId: 50, cantidad: null, unidad: null });
    expect(res.status).toHaveBeenCalledExactlyOnceWith(201);
  });

  it.each([
    ['ingredienteId en texto', { ingredienteId: '20' }],
    ['solo cantidad, sin unidad', { ingredienteId: 20, cantidad: 250 }],
    ['cantidad en texto', { ingredienteId: 20, cantidad: '250', unidad: 'g' }],
    ['cantidad menor que 0.01 (se redondearía a 0)', { ingredienteId: 20, cantidad: 0.004, unidad: 'g' }],
    ['cantidad mayor que la que cabe en NUMERIC(10,2)', { ingredienteId: 20, cantidad: 1e8, unidad: 'g' }],
    ['unidad fuera de la lista oficial', { ingredienteId: 20, cantidad: 1, unidad: 'manojo' }],
  ])('POST / con %s da 400 sin llegar a la BD', async (_caso, body) => {
    req.body = body;

    await ejecutar('post /');

    expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ error: expect.any(String) });
    expect(simulados.anadirIngrediente).not.toHaveBeenCalled();
  });

  it('POST / con un ingrediente que no está en el catálogo da 404', async () => {
    simulados.anadirIngrediente.mockRejectedValue(Object.assign(new Error('fk'), { code: '23503', constraint: 'fk_despensa_ingrediente' }));
    req.body = { ingredienteId: 999 };

    await ejecutar('post /');

    expect(res.status).toHaveBeenCalledExactlyOnceWith(404);
  });

  it('POST / con un ingrediente que ya está en la despensa da 409', async () => {
    simulados.anadirIngrediente.mockResolvedValue(null);
    req.body = { ingredienteId: 20 };

    await ejecutar('post /');

    expect(res.status).toHaveBeenCalledExactlyOnceWith(409);
  });

  it('PATCH /:ingredienteId reemplaza cantidad y unidad; el id llega como número', async () => {
    simulados.actualizarIngrediente.mockResolvedValue({ ...arroz, cantidad: 1, unidad: 'kg' });
    req.params = { ingredienteId: '20' };
    req.body = { cantidad: 1, unidad: 'kg' };

    await ejecutar('patch /:ingredienteId');

    expect(simulados.actualizarIngrediente).toHaveBeenCalledExactlyOnceWith(7, 20, { cantidad: 1, unidad: 'kg' });
    expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ ingrediente: { ...arroz, cantidad: 1, unidad: 'kg' } });
  });

  it('PATCH /:ingredienteId de algo que no está en mi despensa da 404', async () => {
    simulados.actualizarIngrediente.mockResolvedValue(null);
    req.params = { ingredienteId: '20' };

    await ejecutar('patch /:ingredienteId');

    expect(res.status).toHaveBeenCalledExactlyOnceWith(404);
  });

  it.each([
    ['lo quita y responde 204', true, 204],
    ['de algo que no está en mi despensa da 404', false, 404],
  ])('DELETE /:ingredienteId %s', async (_caso, quitado, estado) => {
    simulados.quitarIngrediente.mockResolvedValue(quitado);
    req.params = { ingredienteId: '20' };

    await ejecutar('delete /:ingredienteId');

    expect(simulados.quitarIngrediente).toHaveBeenCalledExactlyOnceWith(7, 20);
    expect(res.status).toHaveBeenCalledExactlyOnceWith(estado);
  });

  it('un id de ingrediente inválido en la URL da 400', async () => {
    req.params = { ingredienteId: 'abc' };

    await ejecutar('delete /:ingredienteId');

    expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
    expect(simulados.quitarIngrediente).not.toHaveBeenCalled();
  });

  it('un error inesperado del servicio pasa a next', async () => {
    const error = new Error('BD caída');
    simulados.listarDespensa.mockRejectedValue(error);

    await ejecutar('get /');

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('GET /api/despensa/recetas/:id', () => {
  const clave = 'get /recetas/:id';
  const disponibilidad = {
    recetaId: 5, tieneTodo: false, tiene: [20],
    faltan: [{ ingredienteId: 30, nombre: 'setas', cantidad: 200, unidad: 'g' }], cobertura: 0.5,
  };

  beforeEach(() => {
    req.params = { id: '5' };
    simulados.calcularDisponibilidad.mockResolvedValue([disponibilidad]);
  });

  it('está protegida con el middleware de autenticación', () => {
    expect(simulados.rutas.get(clave)).toEqual([simulados.requerirAutenticacion, expect.any(Function)]);
  });

  it('sin raciones: devuelve la disponibilidad; usuario y receta llegan como números', async () => {
    await ejecutar(clave);

    expect(simulados.calcularDisponibilidad).toHaveBeenCalledExactlyOnceWith(7, { recetaIds: [5], raciones: undefined });
    expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ disponibilidad });
  });

  it('con raciones=4: el servicio recibe el número 4', async () => {
    req.query = { raciones: '4' };

    await ejecutar(clave);

    expect(simulados.calcularDisponibilidad).toHaveBeenCalledExactlyOnceWith(7, { recetaIds: [5], raciones: 4 });
  });

  it.each([
    ['id de receta en texto', { id: 'abc' }, {}],
    ['id de receta 0', { id: '0' }, {}],
    ['raciones fuera de rango', { id: '5' }, { raciones: '101' }],
  ])('%s da 400 sin llamar al servicio', async (_caso, params, query) => {
    req.params = params;
    req.query = query;

    await ejecutar(clave);

    expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
    expect(simulados.calcularDisponibilidad).not.toHaveBeenCalled();
  });

  it('si la receta no existe da 404', async () => {
    simulados.calcularDisponibilidad.mockResolvedValue([]);

    await ejecutar(clave);

    expect(res.status).toHaveBeenCalledExactlyOnceWith(404);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ error: 'Receta no encontrada.' });
  });

  it('un error del servicio pasa a next', async () => {
    const error = new Error('BD caída');
    simulados.calcularDisponibilidad.mockRejectedValue(error);

    await ejecutar(clave);

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
  });
});

describe('POST /api/despensa/recetas/:id/compra', () => {
  const clave = 'post /recetas/:id/compra';
  const faltan = [{ ingredienteId: 20, nombre: 'arroz', cantidad: 200, unidad: 'g' }];

  beforeEach(() => {
    req.params = { id: '5' };
    req.body = { fechaInicio: '2026-11-30', raciones: 3 };
    simulados.validarFechaInicio.mockReturnValue(true);
    simulados.calcularDisponibilidad.mockResolvedValue([{ recetaId: 5, tieneTodo: false, tiene: [], faltan }]);
    simulados.anadirALaCompra.mockResolvedValue(1);
  });

  it('está protegida con el middleware de autenticación', () => {
    expect(simulados.rutas.get(clave)).toEqual([simulados.requerirAutenticacion, expect.any(Function)]);
  });

  it('recalcula lo que falta en el servidor y lo añade a la lista de esa semana', async () => {
    await ejecutar(clave);

    expect(simulados.validarFechaInicio).toHaveBeenCalledExactlyOnceWith('2026-11-30');
    expect(simulados.calcularDisponibilidad).toHaveBeenCalledExactlyOnceWith(7, { recetaIds: [5], raciones: 3 });
    expect(simulados.anadirALaCompra).toHaveBeenCalledExactlyOnceWith(7, '2026-11-30', faltan);
    expect(res.status).toHaveBeenCalledExactlyOnceWith(200);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ anadidos: 1, fecha_inicio: '2026-11-30' });
  });

  it('sin raciones usa las de la receta (raciones undefined)', async () => {
    req.body = { fechaInicio: '2026-11-30' };

    await ejecutar(clave);

    expect(simulados.calcularDisponibilidad).toHaveBeenCalledExactlyOnceWith(7, { recetaIds: [5], raciones: undefined });
  });

  it.each([
    ['id no válido', { id: 'abc' }, { fechaInicio: '2026-11-30' }, 'Id de receta inválido.'],
    ['raciones 0', { id: '5' }, { fechaInicio: '2026-11-30', raciones: 0 }, 'raciones debe ser un entero entre 1 y 100.'],
    ['raciones 101', { id: '5' }, { fechaInicio: '2026-11-30', raciones: 101 }, 'raciones debe ser un entero entre 1 y 100.'],
    ['raciones en texto', { id: '5' }, { fechaInicio: '2026-11-30', raciones: '2' }, 'raciones debe ser un entero entre 1 y 100.'],
  ])('%s da 400 sin tocar la lista', async (_caso, params, body, mensaje) => {
    req.params = params;
    req.body = body;

    await ejecutar(clave);

    expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ error: mensaje });
    expect(simulados.anadirALaCompra).not.toHaveBeenCalled();
  });

  it('una fecha que no es lunes (o no llega) da 400', async () => {
    simulados.validarFechaInicio.mockReturnValue(false);
    req.body = {};

    await ejecutar(clave);

    expect(simulados.validarFechaInicio).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(res.status).toHaveBeenCalledExactlyOnceWith(400);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ error: 'fechaInicio debe tener formato AAAA-MM-DD y ser un lunes.' });
    expect(simulados.calcularDisponibilidad).not.toHaveBeenCalled();
  });

  it('si la receta no existe da 404 y no toca la lista', async () => {
    simulados.calcularDisponibilidad.mockResolvedValue([]);

    await ejecutar(clave);

    expect(res.status).toHaveBeenCalledExactlyOnceWith(404);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ error: 'Receta no encontrada.' });
    expect(simulados.anadirALaCompra).not.toHaveBeenCalled();
  });

  it('si tengo todo, el servicio recibe una lista vacía y responde anadidos: 0', async () => {
    simulados.calcularDisponibilidad.mockResolvedValue([{ recetaId: 5, tieneTodo: true, tiene: [20], faltan: [] }]);
    simulados.anadirALaCompra.mockResolvedValue(0);

    await ejecutar(clave);

    expect(simulados.anadirALaCompra).toHaveBeenCalledExactlyOnceWith(7, '2026-11-30', []);
    expect(res.json).toHaveBeenCalledExactlyOnceWith({ anadidos: 0, fecha_inicio: '2026-11-30' });
  });

  it('un error del servicio pasa a next', async () => {
    const error = new Error('BD caída');
    simulados.anadirALaCompra.mockRejectedValue(error);

    await ejecutar(clave);

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
  });
});
