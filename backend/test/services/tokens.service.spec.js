import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import jwt from 'jsonwebtoken';

const secretoPrueba = 'ab'.repeat(32);
const clavePrueba = Buffer.from(secretoPrueba, 'hex');

let crearTokenAcceso;
let verificarTokenAcceso;
let duracionTokenSegundos;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-15T12:00:00Z'));
  vi.stubEnv('JWT_SECRET', secretoPrueba);
  vi.resetModules();

  const servicio = await import('../../src/services/tokens.service.js');

  crearTokenAcceso = servicio.crearTokenAcceso;
  verificarTokenAcceso = servicio.verificarTokenAcceso;
  duracionTokenSegundos = servicio.duracionTokenSegundos;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

function firmarToken(cambios = {}, opciones = {}) {
  return jwt.sign(
    {
      tipo: 'acceso',
      sub: '1',
      jti: 'token-prueba',
      version_sesion: 0,
      ...cambios,
    },
    clavePrueba,
    {
      algorithm: 'HS256',
      issuer: 'cooked',
      audience: 'cooked-api',
      expiresIn: 3600,
      ...opciones,
    }
  );
}

describe('Tokens de acceso', () => {
  it('crea un token verificable con los datos de la sesión', () => {
    const token = crearTokenAcceso(1, 2);
    const datos = verificarTokenAcceso(token);

    expect(datos.sub).toBe('1');
    expect(datos.tipo).toBe('acceso');
    expect(datos.version_sesion).toBe(2);
    expect(datos.iss).toBe('cooked');
    expect(datos.aud).toBe('cooked-api');
    expect(datos.jti).toEqual(expect.any(String));
    expect(datos.jti.length).toBeGreaterThan(0);
    expect(datos.exp - datos.iat).toBe(3600);
    expect(duracionTokenSegundos).toBe(3600);
  });

  it('genera un identificador diferente para cada token', () => {
    const primero = verificarTokenAcceso(crearTokenAcceso(1, 0));
    const segundo = verificarTokenAcceso(crearTokenAcceso(1, 0));

    expect(primero.jti).not.toBe(segundo.jti);
  });

  it.each([-1, 1.5, '1', undefined])(
    'rechaza una versión de sesión inválida: %s',
    (version) => {
      expect(() => crearTokenAcceso(1, version)).toThrow(
        'La versión de sesión debe ser un entero no negativo.'
      );
    }
  );

  it('rechaza un token cuando alcanza su caducidad', () => {
    const token = crearTokenAcceso(1, 0);

    vi.setSystemTime(new Date('2026-11-15T13:00:00Z'));

    expect(() => verificarTokenAcceso(token))
      .toThrow(jwt.TokenExpiredError);
  });

  it('rechaza un token firmado con otra clave', () => {
    const token = jwt.sign(
      { tipo: 'acceso', version_sesion: 0 },
      Buffer.from('cd'.repeat(32), 'hex'),
      {
        algorithm: 'HS256',
        subject: '1',
        jwtid: 'token-prueba',
        issuer: 'cooked',
        audience: 'cooked-api',
        expiresIn: 900,
      }
    );

    expect(() => verificarTokenAcceso(token))
      .toThrow(jwt.JsonWebTokenError);
  });

  it.each([
    { issuer: 'otro-emisor' },
    { audience: 'otra-api' },
    { algorithm: 'HS384' },
  ])('rechaza opciones de firma no admitidas: %j', (opciones) => {
    const token = firmarToken({}, opciones);

    expect(() => verificarTokenAcceso(token))
      .toThrow(jwt.JsonWebTokenError);
  });

  it.each([
    { tipo: 'recuperacion' },
    { sub: '0' },
    { sub: 'abc' },
    { jti: '' },
    { version_sesion: -1 },
    { version_sesion: 1.5 },
  ])('rechaza datos de acceso inválidos: %j', (cambios) => {
    const token = firmarToken(cambios);

    expect(() => verificarTokenAcceso(token))
      .toThrow(jwt.JsonWebTokenError);
  });
});