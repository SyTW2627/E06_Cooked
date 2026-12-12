import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutasPost: new Map(),
  query: vi.fn(),
  hash: vi.fn().mockResolvedValue('hash-de-apoyo'),
  verify: vi.fn(),
  crearToken: vi.fn(),
  verificarTokenGoogle: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => ({
    post: (ruta, ...handlers) => {
      simulados.rutasPost.set(ruta, handlers.at(-1));
    },
  }),
}));

vi.mock('../../src/db.js', () => ({
  pool: { query: simulados.query },
}));

vi.mock('argon2', () => ({
  default: {
    hash: simulados.hash,
    verify: simulados.verify,
    argon2id: 2,
  },
}));

vi.mock('../../src/services/tokens.service.js', () => ({
  crearTokenAcceso: simulados.crearToken,
  duracionTokenSegundos: 900,
}));

vi.mock('google-auth-library', () => ({
  OAuth2Client: class {
    verifyIdToken = simulados.verificarTokenGoogle;
  },
}));

await import('../../src/routes/auth.routes.js');

describe('Registro de usuarios', () => {
  let req;
  let res;
  let next;

  const usuarioCreado = {
    id: 1,
    correo: 'prueba@example.com',
    nombre_usuario: 'usuario_prueba',
    nombre_visible: 'Usuario de prueba',
    creado_en: '2026-11-15T12:00:00Z',
  };

  const preparar = () => {
    vi.resetAllMocks();

    simulados.hash.mockResolvedValue('hash-registro');
    simulados.query.mockResolvedValue({
      rows: [usuarioCreado],
    });

    req = {
      body: {
        correo: '  PRUEBA@example.com  ',
        nombre_usuario: '  USUARIO_Prueba  ',
        nombre_visible: '  Usuario de prueba  ',
        contrasena: 'ClavePrueba1',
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

  async function registrar() {
    await simulados.rutasPost.get('/register')(req, res, next);
  }

  it('normaliza los datos y guarda el hash de la contraseña', async () => {
    await registrar();

    expect(simulados.hash).toHaveBeenCalledExactlyOnceWith(
      'ClavePrueba1',
      { type: 2 }
    );

    expect(simulados.query).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      [
        'prueba@example.com',
        'usuario_prueba',
        'Usuario de prueba',
        'hash-registro',
      ]
    );

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Usuario registrado correctamente',
      usuario: usuarioCreado,
    });

    const respuesta = res.json.mock.calls[0][0];
    expect(respuesta.usuario).not.toHaveProperty('contrasena');
    expect(respuesta.usuario).not.toHaveProperty('contrasena_hash');
    expect(next).not.toHaveBeenCalled();
  });

  it('rechaza un campo obligatorio inválido', async () => {
    for (const [campo, valor] of [
      ['correo', undefined],
      ['nombre_usuario', 123],
      ['nombre_visible', null],
      ['contrasena', undefined],
    ]) {
      reiniciar();

      req.body[campo] = valor;

      await registrar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados.hash).not.toHaveBeenCalled();
      expect(simulados.query).not.toHaveBeenCalled();
    }
  });

  it('rechaza un valor que incumple las reglas: =', async () => {
    for (const [campo, valor] of [
      ['correo', 'correo-invalido'],
      ['nombre_usuario', 'ab'],
      ['nombre_visible', '   '],
      ['contrasena', '1234'],
      ['contrasena', 'a'.repeat(19)],
    ]) {
      reiniciar();

      req.body[campo] = valor;

      await registrar();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados.hash).not.toHaveBeenCalled();
      expect(simulados.query).not.toHaveBeenCalled();
    }
  });

  it('devuelve 409 ante un duplicado', async () => {
    for (const constraint of [
      'uq_usuarios_correo',
      'uq_usuarios_nombre_usuario',
    ]) {
      reiniciar();

      simulados.query.mockRejectedValue({
        code: '23505',
        constraint,
      });

      await registrar();

      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith({
        error: 'El correo o el nombre de usuario ya están registrados',
      });
      expect(next).not.toHaveBeenCalled();
    }
  });

  it('envía los errores inesperados al gestor de errores', async () => {
    const error = new Error('Fallo de base de datos');
    simulados.query.mockRejectedValue(error);

    await registrar();

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });
});


describe('Inicio de sesión', () => {
  let req;
  let res;
  let next;

  const usuario = {
    id: 1,
    correo: 'prueba@example.com',
    nombre_usuario: 'usuario_prueba',
    nombre_visible: 'Usuario de prueba',
    contrasena_hash: '$argon2id$hash-de-prueba',
    version_sesion: 2,
  };

  const prepararPrueba = () => {
    vi.resetAllMocks();

    simulados.query.mockResolvedValue({ rows: [usuario] });
    simulados.verify.mockResolvedValue(true);
    simulados.crearToken.mockReturnValue('token-de-prueba');

    req = {
      body: {
        correo: '  PRUEBA@example.com  ',
        contrasena: 'ClavePrueba1',
      },
    };

    res = {
      set: vi.fn().mockReturnThis(),
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    next = vi.fn();
  };
  beforeEach(prepararPrueba);

  function reiniciar() {
    vi.clearAllMocks();
    prepararPrueba();
  }

  async function iniciarSesion() {
    await simulados.rutasPost.get('/login')(req, res, next);
  }

  it('verifica las credenciales y devuelve una sesión sin exponer el hash, rechaza una contraseña incorrecta sin generar un token, rechaza un usuario inexistente realizando la verificación de apoyo y rechaza una cuenta sin contraseña compatible', async () => {
    await iniciarSesion();

    expect(simulados.query).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      ['prueba@example.com']
    );

    expect(simulados.verify).toHaveBeenCalledExactlyOnceWith(
      usuario.contrasena_hash,
      'ClavePrueba1'
    );

    expect(simulados.crearToken).toHaveBeenCalledExactlyOnceWith(1, 2);
    expect(res.set).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(res.status).toHaveBeenCalledWith(200);

    expect(res.json).toHaveBeenCalledWith({
      message: 'Sesión iniciada correctamente',
      token: 'token-de-prueba',
      token_type: 'Bearer',
      expires_in: 900,
      usuario: {
        id: 1,
        correo: 'prueba@example.com',
        nombre_usuario: 'usuario_prueba',
        nombre_visible: 'Usuario de prueba',
      },
    });

    expect(next).not.toHaveBeenCalled();

    reiniciar();

    simulados.verify.mockResolvedValue(false);

    await iniciarSesion();

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Correo o contraseña incorrectos.',
    });
    expect(simulados.crearToken).not.toHaveBeenCalled();

    reiniciar();

    simulados.query.mockResolvedValue({ rows: [] });

    await iniciarSesion();

    expect(simulados.verify).toHaveBeenCalledExactlyOnceWith(
      'hash-de-apoyo',
      'ClavePrueba1'
    );
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Correo o contraseña incorrectos.',
    });
    expect(simulados.crearToken).not.toHaveBeenCalled();

    reiniciar();

    simulados.query.mockResolvedValue({
      rows: [{ ...usuario, contrasena_hash: null }],
    });

    await iniciarSesion();

    expect(simulados.verify).toHaveBeenCalledExactlyOnceWith(
      'hash-de-apoyo',
      'ClavePrueba1'
    );
    expect(res.status).toHaveBeenCalledWith(401);
    expect(simulados.crearToken).not.toHaveBeenCalled();
  });

  it('rechaza credenciales ausentes o de tipo incorrecto', async () => {
    for (const datos of [
      {},
      { correo: 123, contrasena: 'ClavePrueba1' },
      { correo: 'prueba@example.com', contrasena: null },
    ]) {
      reiniciar();

      req.body = datos;

      await iniciarSesion();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados.query).not.toHaveBeenCalled();
      expect(simulados.verify).not.toHaveBeenCalled();
      expect(simulados.crearToken).not.toHaveBeenCalled();
    }
  });

  it('rechaza un valor inválido', async () => {
    for (const [campo, valor] of [
      ['correo', 'correo-invalido'],
      ['contrasena', ''],
      ['contrasena', 'a'.repeat(129)],
    ]) {
      reiniciar();

      req.body[campo] = valor;

      await iniciarSesion();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados.query).not.toHaveBeenCalled();
      expect(simulados.verify).not.toHaveBeenCalled();
      expect(simulados.crearToken).not.toHaveBeenCalled();
    }
  });

  it('envía un fallo de base de datos al gestor de errores y envía un fallo de verificación al gestor de errores', async () => {
    {
      const error = new Error('Base de datos no disponible');
      simulados.query.mockRejectedValue(error);

      await iniciarSesion();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(simulados.crearToken).not.toHaveBeenCalled();
    }

    reiniciar();

    {
      const error = new Error('Fallo al verificar el hash');
      simulados.verify.mockRejectedValue(error);

      await iniciarSesion();

      expect(next).toHaveBeenCalledExactlyOnceWith(error);
      expect(res.status).not.toHaveBeenCalled();
      expect(simulados.crearToken).not.toHaveBeenCalled();
    }
  });
});

describe('Inicio de sesión con Google', () => {
  let req;
  let res;
  let next;

  const payloadGoogle = {
    sub: 'google-123',
    email: '  Prueba@Example.com  ',
    email_verified: true,
    name: '  Usuario Google  ',
    picture: 'https://example.com/avatar.png',
  };

  const usuarioExistente = {
    id: 7,
    correo: 'prueba@example.com',
    nombre_usuario: 'prueba-1a2b3c4d',
    nombre_visible: 'Usuario Google',
    version_sesion: 3,
  };

  const preparar2 = () => {
    vi.resetAllMocks();
    process.env.GOOGLE_CLIENT_ID = 'client-id-prueba';

    simulados.verificarTokenGoogle.mockResolvedValue({
      getPayload: () => payloadGoogle,
    });
    simulados.crearToken.mockReturnValue('token-de-prueba');

    req = { body: { credential: 'credencial-de-google' } };

    res = {
      set: vi.fn().mockReturnThis(),
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    next = vi.fn();
  };
  beforeEach(preparar2);

  function reiniciar() {
    vi.clearAllMocks();
    preparar2();
  }

  async function iniciarConGoogle() {
    await simulados.rutasPost.get('/google')(req, res, next);
  }

  function simularPayload(payload) {
    simulados.verificarTokenGoogle.mockResolvedValue({
      getPayload: () => payload,
    });
  }

  it('rechaza una credencial ausente o inválida', async () => {
    for (const datos of [
      {},
      { credential: 123 },
      { credential: null },
      { credential: '' },
    ]) {
      reiniciar();

      req.body = datos;

      await iniciarConGoogle();

      expect(res.status).toHaveBeenCalledWith(400);
      expect(simulados.verificarTokenGoogle).not.toHaveBeenCalled();
      expect(simulados.query).not.toHaveBeenCalled();
      expect(simulados.crearToken).not.toHaveBeenCalled();
    }
  });

  it('devuelve 500 si no está configurado el ID de cliente de Google, rechaza un token que Google no valida y verifica el token con el ID de cliente como audiencia', async () => {
    delete process.env.GOOGLE_CLIENT_ID;

    await iniciarConGoogle();

    expect(res.status).toHaveBeenCalledWith(500);
    expect(simulados.verificarTokenGoogle).not.toHaveBeenCalled();
    expect(simulados.query).not.toHaveBeenCalled();

    reiniciar();

    simulados.verificarTokenGoogle.mockRejectedValue(new Error('Token inválido'));

    await iniciarConGoogle();

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      error: 'El token de Google no es válido.',
    });
    expect(simulados.query).not.toHaveBeenCalled();
    expect(simulados.crearToken).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    simulados.query.mockResolvedValue({ rows: [usuarioExistente] });

    await iniciarConGoogle();

    expect(simulados.verificarTokenGoogle).toHaveBeenCalledExactlyOnceWith({
      idToken: 'credencial-de-google',
      audience: 'client-id-prueba',
    });
  });

  it('rechaza una cuenta de Google no verificable', async () => {
    for (const [_caso, payload] of [
      ['sin payload', null],
      ['sin sub', { ...payloadGoogle, sub: undefined }],
      ['sin email', { ...payloadGoogle, email: undefined }],
      ['email no verificado', { ...payloadGoogle, email_verified: false }],
      ['email_verified como texto', { ...payloadGoogle, email_verified: 'true' }],
    ]) {
      reiniciar();

      simularPayload(payload);

      await iniciarConGoogle();

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        error: 'No se ha podido verificar tu cuenta de Google.',
      });
      expect(simulados.query).not.toHaveBeenCalled();
      expect(simulados.crearToken).not.toHaveBeenCalled();
    }
  });

  it('inicia sesión con una cuenta ya vinculada a Google sin crear usuarios, crea un usuario nuevo si el correo no existe, devuelve 409 si el correo ya pertenece a una cuenta sin Google y usa la parte local del correo como nombre visible si Google no envía nombre', async () => {
    simulados.query.mockResolvedValueOnce({ rows: [usuarioExistente] });

    await iniciarConGoogle();

    expect(simulados.query).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('google_id'),
      ['google-123']
    );
    expect(simulados.crearToken).toHaveBeenCalledExactlyOnceWith(7, 3);
    expect(res.set).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Sesión iniciada correctamente',
      token: 'token-de-prueba',
      token_type: 'Bearer',
      expires_in: 900,
      usuario: {
        id: 7,
        correo: 'prueba@example.com',
        nombre_usuario: 'prueba-1a2b3c4d',
        nombre_visible: 'Usuario Google',
      },
    });
    expect(next).not.toHaveBeenCalled();

    reiniciar();

    {
      const usuarioNuevo = {
        id: 9,
        correo: 'prueba@example.com',
        nombre_usuario: 'prueba-abcdef12',
        nombre_visible: 'Usuario Google',
        version_sesion: 0,
      };

      simulados.query
        .mockResolvedValueOnce({ rows: [] }) // búsqueda por google_id
        .mockResolvedValueOnce({ rows: [] }) // búsqueda por correo
        .mockResolvedValueOnce({ rows: [usuarioNuevo] }); // INSERT

      await iniciarConGoogle();

      expect(simulados.query).toHaveBeenCalledTimes(3);

      const [consultaInsert, parametrosInsert] = simulados.query.mock.calls[2];
      expect(consultaInsert).toContain('INSERT INTO public.usuarios');
      expect(parametrosInsert).toEqual([
        'prueba@example.com',
        expect.stringMatching(/^prueba-[0-9a-f]{8}$/),
        'Usuario Google',
        'https://example.com/avatar.png',
        'google-123',
      ]);

      expect(simulados.crearToken).toHaveBeenCalledExactlyOnceWith(9, 0);
      expect(res.status).toHaveBeenCalledWith(200);

      const respuesta = res.json.mock.calls[0][0];
      expect(respuesta.usuario).toEqual({
        id: 9,
        correo: 'prueba@example.com',
        nombre_usuario: 'prueba-abcdef12',
        nombre_visible: 'Usuario Google',
      });
      expect(respuesta.usuario).not.toHaveProperty('version_sesion');
    }

    reiniciar();

    simulados.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 4 }] });

    await iniciarConGoogle();

    expect(simulados.query).toHaveBeenCalledTimes(2);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Este correo ya tiene una cuenta en Cooked. Inicia sesión con tu método habitual.',
    });
    expect(simulados.crearToken).not.toHaveBeenCalled();

    reiniciar();

    {
      simularPayload({ ...payloadGoogle, name: undefined, picture: undefined });
      simulados.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [usuarioExistente] });

      await iniciarConGoogle();

      const parametrosInsert = simulados.query.mock.calls[2][1];
      expect(parametrosInsert[2]).toBe('prueba'); // nombre visible
      expect(parametrosInsert[3]).toBeNull();
    }
  });

  it('recorta el nombre visible a 100 caracteres', async () => {
    simularPayload({ ...payloadGoogle, name: 'a'.repeat(150) });
    simulados.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [usuarioExistente] });

    await iniciarConGoogle();

    const parametrosInsert = simulados.query.mock.calls[2][1];
    expect(parametrosInsert[2]).toHaveLength(100);
  });

  it('genera un nombre de usuario válido para', async () => {
    for (const [email, patron] of [
      ['ab@example.com', /^usr-ab-[0-9a-f]{8}$/],
      ['Ana.Lopez+cocina@example.com', /^ana\.lopez-cocina-[0-9a-f]{8}$/],
    ]) {
      reiniciar();

      simularPayload({ ...payloadGoogle, email });
      simulados.query
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [usuarioExistente] });

      await iniciarConGoogle();

      const nombreUsuario = simulados.query.mock.calls[2][1][1];
      expect(nombreUsuario).toMatch(patron);
    }
  });

  it('el nombre de usuario generado cumple las reglas del registro aunque el correo sea largo y envía un fallo de base de datos al gestor de errores', async () => {
    simularPayload({ ...payloadGoogle, email: `${'a'.repeat(80)}@example.com` });
    simulados.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [usuarioExistente] });

    await iniciarConGoogle();

    const nombreUsuario = simulados.query.mock.calls[2][1][1];
    expect(nombreUsuario).toMatch(/^[a-z0-9_.-]{3,50}$/);

    reiniciar();

    const error = new Error('Base de datos no disponible');
    simulados.query.mockRejectedValue(error);

    await iniciarConGoogle();

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(simulados.crearToken).not.toHaveBeenCalled();
  });
});