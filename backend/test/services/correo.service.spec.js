import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const simulados = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
}));

vi.mock('nodemailer', () => ({
  default: { createTransport: simulados.createTransport },
}));

const VARIABLES = [
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'MAIL_FROM',
];

describe('Servicio de correo', () => {
  const entornoOriginal = {};

  const destino = 'prueba@example.com';
  const enlace = 'http://localhost:4200/restablecer-password?token=abc123';

  const preparar = () => {
    vi.resetAllMocks();

    for (const variable of VARIABLES) {
      entornoOriginal[variable] = process.env[variable];
      delete process.env[variable];
    }

    simulados.createTransport.mockReturnValue({ sendMail: simulados.sendMail });
    simulados.sendMail.mockResolvedValue({});
  };
  beforeEach(preparar);

  const limpiar = () => {
    for (const variable of VARIABLES) {
      if (entornoOriginal[variable] === undefined) {
        delete process.env[variable];
      } else {
        process.env[variable] = entornoOriginal[variable];
      }
    }
    vi.restoreAllMocks();
  };
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    preparar();
  }

  // El transporte se crea al importar el módulo, así que cada test
  // fija su entorno y vuelve a importarlo desde cero.
  async function cargarServicio(entorno = {}) {
    vi.resetModules();
    Object.assign(process.env, entorno);
    return import('../../src/services/correo.service.js');
  }

  describe('con SMTP configurado', () => {
    const entornoSmtp = {
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '2525',
      SMTP_USER: 'usuario-smtp',
      SMTP_PASS: 'clave-smtp',
      MAIL_FROM: 'Cooked <no-reply@example.com>',
    };

    it('crea el transporte con host, puerto numérico y credenciales, usa el puerto 587 si no se indica SMTP_PORT, envía el correo con el enlace en texto y en HTML y propaga el error si falla el envío', async () => {
      await cargarServicio(entornoSmtp);

      expect(simulados.createTransport).toHaveBeenCalledExactlyOnceWith({
        host: 'smtp.example.com',
        port: 2525,
        auth: { user: 'usuario-smtp', pass: 'clave-smtp' },
      });

      reiniciar();

      const { SMTP_PORT, ...sinPuerto } = entornoSmtp;

      await cargarServicio(sinPuerto);

      expect(simulados.createTransport).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ port: 587 })
      );

      reiniciar();

      {
        const consola = vi.spyOn(console, 'log').mockImplementation(() => {});
        const { enviarCorreoRecuperacion } = await cargarServicio(entornoSmtp);

        await enviarCorreoRecuperacion(destino, enlace);

        expect(simulados.sendMail).toHaveBeenCalledExactlyOnceWith({
          from: 'Cooked <no-reply@example.com>',
          to: destino,
          subject: 'Restablece tu contraseña de Cooked',
          text: expect.stringContaining(enlace),
          html: expect.stringContaining(`<a href="${enlace}">`),
        });

        const { text, html } = simulados.sendMail.mock.calls[0][0];
        expect(text).toContain('30 minutos');
        expect(html).toContain('30 minutos');

        expect(consola).not.toHaveBeenCalled();
      }

      reiniciar();

      {
        const error = new Error('SMTP caído');
        simulados.sendMail.mockRejectedValue(error);
        const { enviarCorreoRecuperacion } = await cargarServicio(entornoSmtp);

        await expect(enviarCorreoRecuperacion(destino, enlace)).rejects.toBe(error);
      }
    });
  });

  describe('sin SMTP configurado (desarrollo)', () => {
    it('no crea el transporte, muestra el enlace en la consola y no envía ningún correo y trata un SMTP_HOST vacío como no configurado', async () => {
      await cargarServicio();

      expect(simulados.createTransport).not.toHaveBeenCalled();

      reiniciar();

      {
        const consola = vi.spyOn(console, 'log').mockImplementation(() => {});
        const { enviarCorreoRecuperacion } = await cargarServicio();

        await enviarCorreoRecuperacion(destino, enlace);

        expect(consola).toHaveBeenCalledExactlyOnceWith(
          `[DEV] Enlace de recuperación para ${destino}: ${enlace}`
        );
        expect(simulados.sendMail).not.toHaveBeenCalled();
      }

      reiniciar();

      {
        const consola = vi.spyOn(console, 'log').mockImplementation(() => {});
        const { enviarCorreoRecuperacion } = await cargarServicio({ SMTP_HOST: '' });

        await enviarCorreoRecuperacion(destino, enlace);

        expect(simulados.createTransport).not.toHaveBeenCalled();
        expect(consola).toHaveBeenCalledOnce();
      }
    });
  });
});