import { HttpErrorResponse } from '@angular/common/http';
import { NgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GOOGLE_CLIENT_ID } from '../../config/google.config';
import { GoogleIdentityServices } from '../../models/login';
import { AuthService } from '../../services/auth.service';
import { Login } from './login';

const URL_SCRIPT_GOOGLE = 'https://accounts.google.com/gsi/client';
const ERROR_CARGA_GOOGLE = 'No se pudo cargar el inicio de sesión con Google.';

describe('Login', () => {
  const authMock = {
    login: vi.fn(),
    loginGoogle: vi.fn(),
  };

  const googleMock = {
    accounts: { id: { initialize: vi.fn(), renderButton: vi.fn() } },
  };

  const credenciales = {
    correo: 'prueba@example.com',
    contrasena: 'ClavePrueba1',
  };

  const preparar = () => {
    vi.resetAllMocks();
    window.google = googleMock as unknown as GoogleIdentityServices;

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', component: Login }]),
        { provide: AuthService, useValue: authMock },
      ],
    });
  };
  beforeEach(preparar);

  const limpiar = () => {
    delete window.google;
    document
      .querySelectorAll(`script[src="${URL_SCRIPT_GOOGLE}"]`)
      .forEach((script) => script.remove());
  };
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  async function crear(url = '/login') {
    const harness = await RouterTestingHarness.create();
    const componente = await harness.navigateByUrl(url, Login);
    await harness.fixture.whenStable();
    return componente;
  }

  const esperarGoogle = () =>
    vi.waitFor(() => expect(googleMock.accounts.id.initialize).toHaveBeenCalled());

  async function crearConGoogle(url = '/login') {
    const componente = await crear(url);
    await esperarGoogle();
    return componente;
  }

  function respuestaGoogle(credential: string) {
    googleMock.accounts.id.initialize.mock.calls[0][0].callback({ credential });
  }

  function espiarNavegacion() {
    return vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  }

  const scriptGoogle = () =>
    document.querySelector<HTMLScriptElement>(`script[src="${URL_SCRIPT_GOOGLE}"]`);

  const urlConDestino = (destino: string) =>
    `/login?returnUrl=${encodeURIComponent(destino)}`;

  describe('estado inicial', () => {
    it('empieza con la contraseña oculta, sin cargar y sin error, alterna la visibilidad de la contraseña y detecta que se llega tras actualizar la contraseña', async () => {
      {
        const componente = await crear();

        expect(componente.mostrarPassword()).toBe(false);
        expect(componente.cargando()).toBe(false);
        expect(componente.errorLogin()).toBe('');
        expect(componente.form.getRawValue()).toEqual({ correo: '', contrasena: '' });
      }

      reiniciar();

      {
        const componente = await crear();

        componente.alternarPassword();
        expect(componente.mostrarPassword()).toBe(true);

        componente.alternarPassword();
        expect(componente.mostrarPassword()).toBe(false);
      }

      reiniciar();

      {
        const componente = await crear('/login?motivo=contrasena-actualizada');

        expect(componente.contrasenaActualizada).toBe(true);
      }
    }, 15_000);

    it('no marca contrasenaActualizada en', async () => {
      for (const url of ['/login', '/login?motivo=otro']) {
        reiniciar();

        const componente = await crear(url);

        expect(componente.contrasenaActualizada).toBe(false);
      }
    }, 15_000);
  });

  describe('validación del formulario', () => {
    it('no llama al servidor con', async () => {
      for (const [_caso, valores] of [
        ['correo vacío', { correo: '', contrasena: 'ClavePrueba1' }],
        ['correo con formato inválido', { correo: 'no-es-un-correo', contrasena: 'ClavePrueba1' }],
        ['contraseña vacía', { correo: 'prueba@example.com', contrasena: '' }],
      ] satisfies [string, { correo: string; contrasena: string; }][]) {
        reiniciar();

        const componente = await crear();
        componente.form.setValue(valores);

        componente.iniciarSesion();

        expect(authMock.login).not.toHaveBeenCalled();
        expect(componente.cargando()).toBe(false);
        expect(componente.form.controls.correo.touched).toBe(true);
        expect(componente.form.controls.contrasena.touched).toBe(true);
      }
    }, 15_000);
  });

  describe('inicio de sesión', () => {
    it('envía el correo y la contraseña, y queda cargando mientras espera, navega a la raíz si no hay returnUrl y vuelve a la ruta indicada en returnUrl si es interna', async () => {
      {
        authMock.login.mockReturnValue(NEVER);
        const componente = await crear();
        componente.form.setValue(credenciales);
        componente.errorLogin.set('error anterior');

        componente.iniciarSesion();

        expect(authMock.login).toHaveBeenCalledExactlyOnceWith(
          'prueba@example.com',
          'ClavePrueba1'
        );
        expect(componente.cargando()).toBe(true);
        expect(componente.errorLogin()).toBe('');
      }

      reiniciar();

      {
        authMock.login.mockReturnValue(of({}));
        const componente = await crear();
        const navegar = espiarNavegacion();
        componente.form.setValue(credenciales);

        componente.iniciarSesion();

        expect(navegar).toHaveBeenCalledExactlyOnceWith('/');
      }

      reiniciar();

      {
        authMock.login.mockReturnValue(of({}));
        const componente = await crear(urlConDestino('/recetas?orden=nuevas'));
        const navegar = espiarNavegacion();
        componente.form.setValue(credenciales);

        componente.iniciarSesion();

        expect(navegar).toHaveBeenCalledExactlyOnceWith('/recetas?orden=nuevas');
      }
    }, 15_000);

    it('ignora un returnUrl peligroso o inválido', async () => {
      for (const destino of [
        '//evil.com',
        'https://evil.com',
        'recetas',
        '/\\evil.com',
      ]) {
        reiniciar();

        authMock.login.mockReturnValue(of({}));
        const componente = await crear(urlConDestino(destino));
        const navegar = espiarNavegacion();
        componente.form.setValue(credenciales);

        componente.iniciarSesion();

        expect(navegar).toHaveBeenCalledExactlyOnceWith('/');
      }
    }, 15_000);

    it('muestra el error del servidor y deja de cargar y muestra un mensaje genérico si el servidor no responde', async () => {
      {
        authMock.login.mockReturnValue(
          throwError(
            () =>
              new HttpErrorResponse({
                status: 401,
                error: { error: 'Correo o contraseña incorrectos.' },
              })
          )
        );
        const componente = await crear();
        const navegar = espiarNavegacion();
        componente.form.setValue(credenciales);

        componente.iniciarSesion();

        expect(componente.errorLogin()).toBe('Correo o contraseña incorrectos.');
        expect(componente.cargando()).toBe(false);
        expect(navegar).not.toHaveBeenCalled();
      }

      reiniciar();

      {
        authMock.login.mockReturnValue(
          throwError(() => new HttpErrorResponse({ status: 0, error: null }))
        );
        const componente = await crear();
        componente.form.setValue(credenciales);

        componente.iniciarSesion();

        expect(componente.errorLogin()).toBe('No se pudo conectar con el servidor.');
        expect(componente.cargando()).toBe(false);
      }
    }, 15_000);
  });

  describe('inicialización de Google', () => {
    it('inicializa Google Identity Services con el client id de la app, dibuja el botón de Google en su contenedor, no descarga el script si Google ya está cargado, no muestra ningún error si todo va bien y muestra un error si falla la inicialización', async () => {
      await crearConGoogle();

      expect(googleMock.accounts.id.initialize).toHaveBeenCalledExactlyOnceWith({
        client_id: GOOGLE_CLIENT_ID,
        callback: expect.any(Function),
        auto_select: false,
      });

      reiniciar();

      {
        const componente = await crearConGoogle();

        expect(googleMock.accounts.id.renderButton).toHaveBeenCalledExactlyOnceWith(
          componente.googleButton.nativeElement,
          {
            theme: 'outline',
            size: 'large',
            text: 'continue_with',
            shape: 'rectangular',
            width: 250,
            locale: 'es',
          }
        );
      }

      reiniciar();

      await crearConGoogle();

      expect(scriptGoogle()).toBeNull();

      reiniciar();

      {
        const componente = await crearConGoogle();

        expect(componente.errorLogin()).toBe('');
      }

      reiniciar();

      {
        googleMock.accounts.id.initialize.mockImplementation(() => {
          throw new Error('fallo');
        });
        const componente = await crear();

        await vi.waitFor(() => expect(componente.errorLogin()).toBe(ERROR_CARGA_GOOGLE));
        expect(googleMock.accounts.id.renderButton).not.toHaveBeenCalled();
      }
    }, 15_000);

    it('muestra un error si falla el dibujo del botón', async () => {
      googleMock.accounts.id.renderButton.mockImplementation(() => {
        throw new Error('fallo');
      });
      const componente = await crear();

      await vi.waitFor(() => expect(componente.errorLogin()).toBe(ERROR_CARGA_GOOGLE));
    });
  });

  describe('carga del script de Google', () => {
    const prepararPrueba = () => {
      delete window.google;
    };
    beforeEach(prepararPrueba);

    function reiniciar() {
      limpiar();
      vi.clearAllMocks();
      TestBed.resetTestingModule();
      preparar();
      prepararPrueba();
    }

    it('añade el script de Google al documento con async y defer, espera a que el script cargue antes de inicializar Google, muestra un error si el script carga pero Google no queda disponible y muestra un error si el script no se puede descargar', async () => {
      await crear();

      const script = scriptGoogle();

      expect(script).not.toBeNull();
      expect(script?.async).toBe(true);
      expect(script?.defer).toBe(true);
      expect(script?.parentElement).toBe(document.head);

      reiniciar();

      await crear();

      expect(googleMock.accounts.id.initialize).not.toHaveBeenCalled();

      window.google = googleMock as unknown as GoogleIdentityServices;
      scriptGoogle()?.dispatchEvent(new Event('load'));

      await esperarGoogle();
      expect(googleMock.accounts.id.renderButton).toHaveBeenCalledOnce();

      reiniciar();

      {
        const componente = await crear();

        scriptGoogle()?.dispatchEvent(new Event('load'));

        await vi.waitFor(() => expect(componente.errorLogin()).toBe(ERROR_CARGA_GOOGLE));
        expect(googleMock.accounts.id.initialize).not.toHaveBeenCalled();
      }

      reiniciar();

      {
        const componente = await crear();

        scriptGoogle()?.dispatchEvent(new Event('error'));

        await vi.waitFor(() => expect(componente.errorLogin()).toBe(ERROR_CARGA_GOOGLE));
        expect(googleMock.accounts.id.initialize).not.toHaveBeenCalled();
      }
    }, 15_000);
  });

  describe('inicio de sesión con Google', () => {
    it('ejecuta la respuesta de Google dentro de la zona de Angular, envía el token de Google y queda cargando mientras espera, no llama al servidor si Google no devuelve un token y navega a la raíz si no hay returnUrl', async () => {
      authMock.loginGoogle.mockReturnValue(NEVER);
      await crearConGoogle();
      const zona = vi.spyOn(TestBed.inject(NgZone), 'run');

      respuestaGoogle('token-google');

      expect(zona).toHaveBeenCalledOnce();

      reiniciar();

      {
        authMock.loginGoogle.mockReturnValue(NEVER);
        const componente = await crearConGoogle();
        componente.errorLogin.set('error anterior');

        respuestaGoogle('token-google');

        expect(authMock.loginGoogle).toHaveBeenCalledExactlyOnceWith('token-google');
        expect(componente.cargando()).toBe(true);
        expect(componente.errorLogin()).toBe('');
      }

      reiniciar();

      {
        const componente = await crearConGoogle();

        respuestaGoogle('');

        expect(authMock.loginGoogle).not.toHaveBeenCalled();
        expect(componente.errorLogin()).toBe('Google no ha devuelto un token válido.');
        expect(componente.cargando()).toBe(false);
      }

      reiniciar();

      authMock.loginGoogle.mockReturnValue(of({}));
      await crearConGoogle();
      const navegar = espiarNavegacion();

      respuestaGoogle('token-google');

      expect(navegar).toHaveBeenCalledExactlyOnceWith('/');
    }, 15_000);

    it('vuelve a la ruta indicada en returnUrl si es interna', async () => {
      authMock.loginGoogle.mockReturnValue(of({}));
      await crearConGoogle(urlConDestino('/planificador'));
      const navegar = espiarNavegacion();

      respuestaGoogle('token-google');

      expect(navegar).toHaveBeenCalledExactlyOnceWith('/planificador');
    });

    it('ignora un returnUrl peligroso o inválido', async () => {
      for (const destino of [
        '//evil.com',
        'https://evil.com',
        'recetas',
        '/\\evil.com',
      ]) {
        reiniciar();

        authMock.loginGoogle.mockReturnValue(of({}));
        await crearConGoogle(urlConDestino(destino));
        const navegar = espiarNavegacion();

        respuestaGoogle('token-google');

        expect(navegar).toHaveBeenCalledExactlyOnceWith('/');
      }
    }, 15_000);

    it('muestra el error del servidor y deja de cargar y muestra un mensaje genérico si el servidor no da detalle', async () => {
      {
        authMock.loginGoogle.mockReturnValue(
          throwError(
            () =>
              new HttpErrorResponse({
                status: 401,
                error: { error: 'La cuenta de Google no está verificada.' },
              })
          )
        );
        const componente = await crearConGoogle();
        const navegar = espiarNavegacion();

        respuestaGoogle('token-google');

        expect(componente.errorLogin()).toBe('La cuenta de Google no está verificada.');
        expect(componente.cargando()).toBe(false);
        expect(navegar).not.toHaveBeenCalled();
      }

      reiniciar();

      {
        authMock.loginGoogle.mockReturnValue(
          throwError(() => new HttpErrorResponse({ status: 0, error: null }))
        );
        const componente = await crearConGoogle();

        respuestaGoogle('token-google');

        expect(componente.errorLogin()).toBe('No se pudo iniciar sesión con Google.');
        expect(componente.cargando()).toBe(false);
      }
    }, 15_000);
  });
});