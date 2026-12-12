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

const preparar = async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-15T12:00:00Z'));
  vi.stubEnv('JWT_SECRET', secretoPrueba);
  vi.resetModules();

  const servicio = await import('../../src/services/tokens.service.js');

  crearTokenAcceso = servicio.crearTokenAcceso;
  verificarTokenAcceso = servicio.verificarTokenAcceso;
  duracionTokenSegundos = servicio.duracionTokenSegundos;
};
beforeEach(preparar);

const limpiar = () => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
};
afterEach(limpiar);

async function reiniciar() {
  await limpiar();
  vi.clearAllMocks();
  await preparar();
}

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
  it('crea un token verificable con los datos de la sesión y genera un identificador diferente para cada token', async () => {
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

    await reiniciar();

    const primero = verificarTokenAcceso(crearTokenAcceso(1, 0));
    const segundo = verificarTokenAcceso(crearTokenAcceso(1, 0));

    expect(primero.jti).not.toBe(segundo.jti);
  });

  it('rechaza una versión de sesión inválida', async () => {
    for (const version of [-1, 1.5, '1', undefined]) {
      await reiniciar();

      expect(() => crearTokenAcceso(1, version)).toThrow(
        'La versión de sesión debe ser un entero no negativo.'
      );
    }
  });

  it('rechaza un token cuando alcanza su caducidad y rechaza un token firmado con otra clave', async () => {
    {
      const token = crearTokenAcceso(1, 0);

      vi.setSystemTime(new Date('2026-11-15T13:00:00Z'));

      expect(() => verificarTokenAcceso(token))
        .toThrow(jwt.TokenExpiredError);
    }

    await reiniciar();

    {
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
    }
  });

  it('rechaza opciones de firma no admitidas', async () => {
    for (const opciones of [
      { issuer: 'otro-emisor' },
      { audience: 'otra-api' },
      { algorithm: 'HS384' },
    ]) {
      await reiniciar();

      const token = firmarToken({}, opciones);

      expect(() => verificarTokenAcceso(token))
        .toThrow(jwt.JsonWebTokenError);
    }
  });

  it('rechaza datos de acceso inválidos', async () => {
    for (const cambios of [
      { tipo: 'recuperacion' },
      { sub: '0' },
      { sub: 'abc' },
      { jti: '' },
      { version_sesion: -1 },
      { version_sesion: 1.5 },
    ]) {
      await reiniciar();

      const token = firmarToken(cambios);

      expect(() => verificarTokenAcceso(token))
        .toThrow(jwt.JsonWebTokenError);
    }
  });
});