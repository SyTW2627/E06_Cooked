import { beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';

vi.mock('../../src/db.js', () => ({
  pool: {
    query: vi.fn(),
  },
}));

vi.mock('../../src/services/tokens.service.js', () => ({
  verificarTokenAcceso: vi.fn(),
}));

import { pool } from '../../src/db.js';
import { verificarTokenAcceso } from '../../src/services/tokens.service.js';
import { requerirAutenticacion } from '../../src/middleware/auth.middleware.js';

describe('requerirAutenticacion', () => {
  let req;
  let res;
  let next;

  const datosToken = {
    sub: '1',
    jti: 'identificador-token',
    exp: 1_900_000_000,
    version_sesion: 2,
  };

  const usuario = {
    id: 1,
    correo: 'prueba@example.com',
    nombre_usuario: 'usuario_prueba',
    nombre_visible: 'Usuario de prueba',
    avatar_url: null,
    creado_en: '2026-11-01T10:00:00Z',
    actualizado_en: '2026-11-01T10:00:00Z',
    version_sesion: 2,
  };

  beforeEach(() => {
    vi.resetAllMocks();

    req = {
      get: vi.fn().mockReturnValue('Bearer token-de-prueba'),
    };

    res = {
      set: vi.fn().mockReturnThis(),
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };

    next = vi.fn();

    verificarTokenAcceso.mockReturnValue(datosToken);
    pool.query.mockResolvedValue({ rows: [usuario] });
  });

  function comprobarRechazo() {
    expect(res.set).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(res.set).toHaveBeenCalledWith('WWW-Authenticate', 'Bearer');
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Sesión no válida o caducada. Inicia sesión.',
    });
    expect(next).not.toHaveBeenCalled();
    expect(req.usuario).toBeUndefined();
    expect(req.auth).toBeUndefined();
  }

  it('rechaza una petición sin cabecera de autorización', async () => {
    req.get.mockReturnValue(undefined);

    await requerirAutenticacion(req, res, next);

    comprobarRechazo();
    expect(verificarTokenAcceso).not.toHaveBeenCalled();
    expect(pool.query).not.toHaveBeenCalled();
  });

  it.each([
    'Basic credenciales',
    'Bearer',
    'Bearer token otro-token',
  ])('rechaza una cabecera mal formada: %s', async (cabecera) => {
    req.get.mockReturnValue(cabecera);

    await requerirAutenticacion(req, res, next);

    comprobarRechazo();
    expect(verificarTokenAcceso).not.toHaveBeenCalled();
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('rechaza un token inválido', async () => {
    verificarTokenAcceso.mockImplementation(() => {
      throw new jwt.JsonWebTokenError('Firma inválida');
    });

    await requerirAutenticacion(req, res, next);

    comprobarRechazo();
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('rechaza un token caducado', async () => {
    verificarTokenAcceso.mockImplementation(() => {
      throw new jwt.TokenExpiredError('Token caducado', new Date());
    });

    await requerirAutenticacion(req, res, next);

    comprobarRechazo();
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('rechaza la sesión si el usuario ya no existe', async () => {
    pool.query.mockResolvedValue({ rows: [] });

    await requerirAutenticacion(req, res, next);

    comprobarRechazo();
  });

  it('rechaza una sesión revocada por un cambio de versión', async () => {
    pool.query.mockResolvedValue({
      rows: [{ ...usuario, version_sesion: 3 }],
    });

    await requerirAutenticacion(req, res, next);

    comprobarRechazo();
  });

  it('permite el acceso y añade los datos del usuario y la sesión', async () => {
    await requerirAutenticacion(req, res, next);

    expect(verificarTokenAcceso)
      .toHaveBeenCalledExactlyOnceWith('token-de-prueba');

    expect(pool.query).toHaveBeenCalledWith(
      expect.any(String),
      ['1']
    );

    expect(req.usuario).toEqual({
      id: 1,
      correo: 'prueba@example.com',
      nombre_usuario: 'usuario_prueba',
      nombre_visible: 'Usuario de prueba',
      avatar_url: null,
      creado_en: '2026-11-01T10:00:00Z',
      actualizado_en: '2026-11-01T10:00:00Z',
    });

    expect(req.usuario).not.toHaveProperty('version_sesion');

    expect(req.auth).toEqual({
      usuarioId: '1',
      tokenId: 'identificador-token',
      expiraEn: 1_900_000_000,
      versionSesion: 2,
    });

    expect(res.set).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(res.status).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledExactlyOnceWith();
  });

  it('pasa al gestor de errores un fallo de la base de datos', async () => {
    const error = new Error('Base de datos no disponible');
    pool.query.mockRejectedValue(error);

    await requerirAutenticacion(req, res, next);

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(req.usuario).toBeUndefined();
  });

  it('pasa al gestor de errores un fallo inesperado al verificar el token', async () => {
    const error = new Error('Fallo interno');

    verificarTokenAcceso.mockImplementation(() => {
      throw error;
    });

    await requerirAutenticacion(req, res, next);

    expect(next).toHaveBeenCalledExactlyOnceWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(pool.query).not.toHaveBeenCalled();
  });
});