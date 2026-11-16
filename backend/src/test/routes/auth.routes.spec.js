import { beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  rutasPost: new Map(),
  query: vi.fn(),
  hash: vi.fn().mockResolvedValue('hash-de-apoyo'),
  verify: vi.fn(),
  crearToken: vi.fn(),
}));

vi.mock('express', () => ({
  Router: () => ({
    post: (ruta, ...handlers) => {
      simulados.rutasPost.set(ruta, handlers.at(-1));
    },
  }),
}));

vi.mock('../../db.js', () => ({
  pool: { query: simulados.query },
}));

vi.mock('argon2', () => ({
  default: {
    hash: simulados.hash,
    verify: simulados.verify,
    argon2id: 2,
  },
}));

vi.mock('../../services/tokens.service.js', () => ({
  crearTokenAcceso: simulados.crearToken,
  duracionTokenSegundos: 900,
}));

vi.mock('google-auth-library', () => ({
  OAuth2Client: class {
    verifyIdToken = vi.fn();
  },
}));

await import('../../routes/auth.routes.js');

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

  beforeEach(() => {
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
  });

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

  it.each([
    ['correo', undefined],
    ['nombre_usuario', 123],
    ['nombre_visible', null],
    ['contrasena', undefined],
  ])('rechaza un campo obligatorio inválido: %s', async (campo, valor) => {
    req.body[campo] = valor;

    await registrar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.hash).not.toHaveBeenCalled();
    expect(simulados.query).not.toHaveBeenCalled();
  });

  it.each([
    ['correo', 'correo-invalido'],
    ['nombre_usuario', 'ab'],
    ['nombre_visible', '   '],
    ['contrasena', '1234'],
    ['contrasena', 'a'.repeat(19)],
  ])('rechaza un valor que incumple las reglas: %s = %s', async (campo, valor) => {
    req.body[campo] = valor;

    await registrar();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.hash).not.toHaveBeenCalled();
    expect(simulados.query).not.toHaveBeenCalled();
  });

  it.each([
    'uq_usuarios_correo',
    'uq_usuarios_nombre_usuario',
  ])('devuelve 409 ante un duplicado: %s', async (constraint) => {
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

  beforeEach(() => {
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
  });

  async function iniciarSesion() {
    await simulados.rutasPost.get('/login')(req, res, next);
  }

  it('verifica las credenciales y devuelve una sesión sin exponer el hash', async () => {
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
  });

  it('rechaza una contraseña incorrecta sin generar un token', async () => {
    simulados.verify.mockResolvedValue(false);

    await iniciarSesion();

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Correo o contraseña incorrectos.',
    });
    expect(simulados.crearToken).not.toHaveBeenCalled();
  });

  it('rechaza un usuario inexistente realizando la verificación de apoyo', async () => {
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
  });

  it('rechaza una cuenta sin contraseña compatible', async () => {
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

  it.each([
    {},
    { correo: 123, contrasena: 'ClavePrueba1' },
    { correo: 'prueba@example.com', contrasena: null },
  ])('rechaza credenciales ausentes o de tipo incorrecto: %j', async (datos) => {
    req.body = datos;

    await iniciarSesion();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.query).not.toHaveBeenCalled();
    expect(simulados.verify).not.toHaveBeenCalled();
    expect(simulados.crearToken).not.toHaveBeenCalled();
  });

  it.each([
    ['correo', 'correo-invalido'],
    ['contrasena', ''],
    ['contrasena', 'a'.repeat(129)],
  ])('rechaza un valor inválido: %s', async (campo, valor) => {
    req.body[campo] = valor;

    await iniciarSesion();

    expect(res.status).toHaveBeenCalledWith(400);
    expect(simulados.query).not.toHaveBeenCalled();
    expect(simulados.verify).not.toHaveBeenCalled();
    expect(simulados.crearToken).not.toHaveBeenCalled();
  });

  it('envía un fallo de base de datos al gestor de errores', async () => {
    const error = new Error('Base de datos no disponible');
    simulados.query.mockRejectedValue(error);

    await iniciarSesion();

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(simulados.crearToken).not.toHaveBeenCalled();
  });

  it('envía un fallo de verificación al gestor de errores', async () => {
    const error = new Error('Fallo al verificar el hash');
    simulados.verify.mockRejectedValue(error);

    await iniciarSesion();

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(simulados.crearToken).not.toHaveBeenCalled();
  });
});