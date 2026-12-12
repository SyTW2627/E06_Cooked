import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutas: new Map(),
  query: vi.fn(),
  hash: vi.fn(),
  verify: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => {
    const router = {};

    for (const metodo of ['get', 'post', 'patch', 'put']) {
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

vi.mock('../../src/db.js', () => ({
  pool: {
    query: simulados.query,
  },
}));

vi.mock('argon2', () => ({
  default: {
    hash: simulados.hash,
    verify: simulados.verify,
    argon2id: 2,
  },
}));

vi.mock('../../src/middleware/auth.middleware.js', () => ({
  requerirAutenticacion: vi.fn(),
}));

vi.mock('../../src/middleware/avatar.middleware.js', () => ({
  recibirAvatar: vi.fn(),
  guardarAvatar: vi.fn(),
}));

vi.mock('../../src/services/estadisticas.service.js', () => ({
  obtenerEstadisticasPerfil: vi.fn(),
}));

vi.mock('../../src/services/resenas.service.js', () => ({
  listarMisResenas: vi.fn(),
}));

await import('../../src/routes/usuario.routes.js');
const { obtenerEstadisticasPerfil } = await import('../../src/services/estadisticas.service.js');
const { listarMisResenas } = await import('../../src/services/resenas.service.js');

describe('Actualización del perfil', () => {
  let req;
  let res;
  let next;

  const usuarioActualizado = {
    id: 7,
    correo: 'prueba@example.com',
    nombre_usuario: 'joel_prueba',
    nombre_visible: 'Joel',
    avatar_url: null,
    creado_en: '2026-11-01T10:00:00Z',
    actualizado_en: '2026-11-15T12:00:00Z',
  };

  const preparar = () => {
    vi.resetAllMocks();

    simulados.query.mockResolvedValue({
      rows: [usuarioActualizado],
    });

    req = {
      usuario: { id: 7 },
      body: {
        nombre_visible: '  Joel  ',
        nombre_usuario: '  JOEL_Prueba  ',
      },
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

  async function actualizarPerfil() {
    await simulados.rutas.get('patch /me')(
      req,
      res,
      next
    );
  }

  it('actualiza los datos normalizados del usuario autenticado, permite actualizar un único campo, rechaza cambiar la identidad mediante el cuerpo de la petición, rechaza datos inválidos antes de consultar la base de datos y devuelve 404 si el usuario ya no existe', async () => {
    await actualizarPerfil();

    expect(simulados.query).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      ['Joel', 'joel_prueba', 7]
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Perfil actualizado correctamente',
      usuario: usuarioActualizado,
    });
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    req.body = { nombre_visible: 'Joel' };

    await actualizarPerfil();

    expect(simulados.query).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      ['Joel', 7]
    );
    expect(res.status).toHaveBeenCalledWith(200);

    reiniciar();

    req.body = {
      id: 99,
      nombre_visible: 'Otro usuario',
    };

    await actualizarPerfil();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.query).not.toHaveBeenCalled();

    reiniciar();

    req.body = { nombre_visible: '   ' };

    await actualizarPerfil();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'El nombre visible debe tener entre 1 y 100 caracteres.',
    });
    expect(simulados.query).not.toHaveBeenCalled();

    reiniciar();

    simulados.query.mockResolvedValue({ rows: [] });

    await actualizarPerfil();

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: 'No se ha encontrado tu perfil.',
    });
  });

  it('devuelve 409 cuando el nombre de usuario está ocupado y envía los errores inesperados al gestor de errores', async () => {
    simulados.query.mockRejectedValue({
      code: '23505',
      constraint: 'uq_usuarios_nombre_usuario',
    });

    await actualizarPerfil();

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: 'El nombre de usuario ya está registrado.',
    });
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    {
      const error = new Error('Fallo de base de datos');
      simulados.query.mockRejectedValue(error);

      await actualizarPerfil();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    }
  });
});

describe('Cambio de contraseña', () => {
  let req;
  let res;
  let next;

  const prepararPrueba = () => {
    vi.resetAllMocks();

    req = {
      usuario: { id: 7 },
      auth: { versionSesion: 2 },
      body: {
        contrasena_actual: 'Actual123',
        contrasena_nueva: 'Nueva123',
      },
    };

    res = {
      set: vi.fn().mockReturnThis(),
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    next = vi.fn();

    simulados.verify.mockResolvedValue(true);
    simulados.hash.mockResolvedValue('hash-nuevo');

    simulados.query
      .mockResolvedValueOnce({
        rows: [{
          contrasena_hash: 'hash-actual',
          version_sesion: 2,
        }],
      })
      .mockResolvedValueOnce({
        rows: [{ id: 7 }],
      });
  };
  beforeEach(prepararPrueba);

  function reiniciar() {
    vi.clearAllMocks();
    prepararPrueba();
  }

  async function cambiarContrasena() {
    await simulados.rutas.get('patch /me/contrasena')(
      req,
      res,
      next
    );
  }

  it('verifica la contraseña y guarda el nuevo hash con control de versión, rechaza una contraseña actual incorrecta y rechaza una contraseña nueva igual a la actual', async () => {
    await cambiarContrasena();

    expect(simulados.verify).toHaveBeenCalledExactlyOnceWith(
      'hash-actual',
      'Actual123'
    );

    expect(simulados.hash).toHaveBeenCalledExactlyOnceWith(
      'Nueva123',
      { type: 2 }
    );

    expect(simulados.query).toHaveBeenCalledTimes(2);
    expect(simulados.query).toHaveBeenNthCalledWith(
      1,
      expect.any(String),
      [7]
    );
    expect(simulados.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining(
        'version_sesion = version_sesion + 1'
      ),
      ['hash-nuevo', 7, 2, 'hash-actual']
    );

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      message:
        'Contraseña actualizada correctamente. Inicia sesión de nuevo.',
    });
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    simulados.verify.mockResolvedValue(false);

    await cambiarContrasena();

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      error: 'La contraseña actual no es correcta.',
    });
    expect(simulados.hash).not.toHaveBeenCalled();
    expect(simulados.query).toHaveBeenCalledTimes(1);

    reiniciar();

    req.body.contrasena_nueva = 'Actual123';

    await cambiarContrasena();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.hash).not.toHaveBeenCalled();
    expect(simulados.query).toHaveBeenCalledTimes(1);
  });

  it('rechaza una contraseña nueva de caracteres antes de consultar la base de datos', async () => {
    for (const longitud of [4, 19]) {
      reiniciar();

      req.body.contrasena_nueva = 'a'.repeat(longitud);

      await cambiarContrasena();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados.query).not.toHaveBeenCalled();
      expect(simulados.hash).not.toHaveBeenCalled();
    }
  });

  it('rechaza campos adicionales en el cuerpo, rechaza una sesión cuya versión ya ha cambiado, rechaza la operación si la cuenta cambia durante la actualización y envía un fallo de base de datos al gestor de errores', async () => {
    req.body.id = 99;

    await cambiarContrasena();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.query).not.toHaveBeenCalled();

    reiniciar();

    simulados.query.mockReset();
    simulados.query.mockResolvedValueOnce({
      rows: [{
        contrasena_hash: 'hash-actual',
        version_sesion: 3,
      }],
    });

    await cambiarContrasena();

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.set).toHaveBeenCalledWith(
      'WWW-Authenticate',
      'Bearer'
    );
    expect(simulados.verify).not.toHaveBeenCalled();
    expect(simulados.hash).not.toHaveBeenCalled();

    reiniciar();

    simulados.query.mockReset();
    simulados.query
      .mockResolvedValueOnce({
        rows: [{
          contrasena_hash: 'hash-actual',
          version_sesion: 2,
        }],
      })
      .mockResolvedValueOnce({
        rows: [],
      });

    await cambiarContrasena();

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      error:
        'La cuenta ha cambiado durante la operación. Inicia sesión de nuevo.',
    });

    reiniciar();

    {
      const error = new Error('Base de datos no disponible');

      simulados.query.mockReset();
      simulados.query.mockRejectedValueOnce(error);

      await cambiarContrasena();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(simulados.hash).not.toHaveBeenCalled();
    }
  });
});

describe('Datos propios y avatar', () => {
  const imagen = Buffer.from('webp');
  const usuario = { id: 7, nombre_usuario: 'joel' };

  const preparar2 = () => vi.resetAllMocks();
  beforeEach(preparar2);

  function reiniciar() {
    vi.clearAllMocks();
    preparar2();
  }

  async function comprobarRuta({ clave, entrada = {}, simulado, valor, espera, llamada }) {
    const req = { usuario: { id: 7 }, params: {}, query: {}, avatarGuardado: { datos: imagen }, ...entrada };
    const res = Object.fromEntries(['status', 'json', 'set', 'send'].map(metodo => [metodo, vi.fn().mockReturnThis()]));
    const next = vi.fn();
    simulado?.mockResolvedValue(valor);

    await simulados.rutas.get(clave)(req, res, next);

    expect(res[espera[0]]).toHaveBeenCalledWith(...espera.slice(1));
    if (llamada) expect(simulado).toHaveBeenCalledWith(...llamada);

    if (simulado) {
      const fallo = new Error('BD caída');
      simulado.mockRejectedValue(fallo);
      await simulados.rutas.get(clave)(req, res, next);
      expect(next).toHaveBeenCalledWith(fallo);
    }
  }

  it('responde', async () => {
    for (const fila of [
      { clave: 'get /me', espera: ['json', { usuario: { id: 7 } }] },
      { clave: 'get /me/estadisticas', simulado: obtenerEstadisticasPerfil, valor: { amigos: 2 }, espera: ['json', { estadisticas: { amigos: 2 } }], llamada: [7] },
      { clave: 'get /me/resenas', entrada: { query: { pagina: 'x' } }, espera: ['status', 400] },
      {
        clave: 'get /me/resenas', entrada: { query: { pagina: '2', limite: '80' } }, simulado: listarMisResenas,
        valor: { items: [] }, espera: ['json', { items: [] }], llamada: [7, 2, 50],
      },
    ]) {
      reiniciar();

      await comprobarRuta(fila);
    }
  });

  it('responde', async () => {
    for (const fila of [
      { clave: 'post /me/avatar', simulado: simulados.query, valor: { rows: [usuario] }, espera: ['status', 200], llamada: [expect.any(String), [imagen, expect.stringMatching(/^\/api\/usuario\/7\/avatar\?v=/), 7]] },
      { clave: 'post /me/avatar', simulado: simulados.query, valor: { rows: [] }, espera: ['status', 404] },
      { clave: 'get /:id/avatar', entrada: { params: { id: '0' } }, espera: ['status', 400] },
      { clave: 'get /:id/avatar', entrada: { params: { id: '7' } }, simulado: simulados.query, valor: { rows: [] }, espera: ['status', 404] },
      {
        clave: 'get /:id/avatar', entrada: { params: { id: '7' } }, simulado: simulados.query,
        valor: { rows: [{ avatar_datos: imagen }] }, espera: ['send', imagen], llamada: [expect.any(String), [7]],
      },
    ]) {
      reiniciar();

      await comprobarRuta(fila);
    }
  });
});
