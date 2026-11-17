import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GoogleIdentityServices } from '../../models/login';
import { AuthService } from '../../services/auth.service';
import { Login } from './login';

describe('Login', () => {
  const authMock = {
    login: vi.fn(),
    loginGoogle: vi.fn(),
  };

  // Con window.google ya definido, el componente no intenta descargar el script de Google.
  const googleMock = {
    accounts: { id: { initialize: vi.fn(), renderButton: vi.fn() } },
  };

  const credenciales = {
    correo: 'prueba@example.com',
    contrasena: 'ClavePrueba1',
  };

  beforeEach(() => {
    vi.resetAllMocks();
    window.google = googleMock as unknown as GoogleIdentityServices;

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', component: Login }]),
        { provide: AuthService, useValue: authMock },
      ],
    });
  });

  afterEach(() => {
    delete window.google;
  });

  // Se navega a /login con el router real para que ActivatedRoute tenga los query params.
  async function crear(url = '/login') {
    const harness = await RouterTestingHarness.create();
    const componente = await harness.navigateByUrl(url, Login);
    await harness.fixture.whenStable();
    return componente;
  }

  // Se llama después de crear() para no interferir con la navegación inicial.
  function espiarNavegacion() {
    return vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  }

  const urlConDestino = (destino: string) =>
    `/login?returnUrl=${encodeURIComponent(destino)}`;

  describe('estado inicial', () => {
    it('empieza con la contraseña oculta, sin cargar y sin error', async () => {
      const componente = await crear();

      expect(componente.mostrarPassword()).toBe(false);
      expect(componente.cargando()).toBe(false);
      expect(componente.errorLogin()).toBe('');
      expect(componente.form.getRawValue()).toEqual({ correo: '', contrasena: '' });
    });

    it('alterna la visibilidad de la contraseña', async () => {
      const componente = await crear();

      componente.alternarPassword();
      expect(componente.mostrarPassword()).toBe(true);

      componente.alternarPassword();
      expect(componente.mostrarPassword()).toBe(false);
    });

    it('detecta que se llega tras actualizar la contraseña', async () => {
      const componente = await crear('/login?motivo=contrasena-actualizada');

      expect(componente.contrasenaActualizada).toBe(true);
    });

    it.each(['/login', '/login?motivo=otro'])(
      'no marca contrasenaActualizada en %s',
      async (url) => {
        const componente = await crear(url);

        expect(componente.contrasenaActualizada).toBe(false);
      }
    );
  });

  describe('validación del formulario', () => {
    it.each([
      ['correo vacío', { correo: '', contrasena: 'ClavePrueba1' }],
      ['correo con formato inválido', { correo: 'no-es-un-correo', contrasena: 'ClavePrueba1' }],
      ['contraseña vacía', { correo: 'prueba@example.com', contrasena: '' }],
    ])('no llama al servidor con %s', async (_caso, valores) => {
      const componente = await crear();
      componente.form.setValue(valores);

      componente.iniciarSesion();

      expect(authMock.login).not.toHaveBeenCalled();
      expect(componente.cargando()).toBe(false);
      expect(componente.form.controls.correo.touched).toBe(true);
      expect(componente.form.controls.contrasena.touched).toBe(true);
    });
  });

  describe('inicio de sesión', () => {
    it('envía el correo y la contraseña, y queda cargando mientras espera', async () => {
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
    });

    it('navega a la raíz si no hay returnUrl', async () => {
      authMock.login.mockReturnValue(of({}));
      const componente = await crear();
      const navegar = espiarNavegacion();
      componente.form.setValue(credenciales);

      componente.iniciarSesion();

      expect(navegar).toHaveBeenCalledExactlyOnceWith('/');
    });

    it('vuelve a la ruta indicada en returnUrl si es interna', async () => {
      authMock.login.mockReturnValue(of({}));
      const componente = await crear(urlConDestino('/recetas?orden=nuevas'));
      const navegar = espiarNavegacion();
      componente.form.setValue(credenciales);

      componente.iniciarSesion();

      expect(navegar).toHaveBeenCalledExactlyOnceWith('/recetas?orden=nuevas');
    });

    it.each([
      '//evil.com',
      'https://evil.com',
      'recetas',
      '/\\evil.com',
    ])('ignora un returnUrl peligroso o inválido: %s', async (destino) => {
      authMock.login.mockReturnValue(of({}));
      const componente = await crear(urlConDestino(destino));
      const navegar = espiarNavegacion();
      componente.form.setValue(credenciales);

      componente.iniciarSesion();

      expect(navegar).toHaveBeenCalledExactlyOnceWith('/');
    });

    it('muestra el error del servidor y deja de cargar', async () => {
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
    });

    it('muestra un mensaje genérico si el servidor no responde', async () => {
      authMock.login.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 0, error: null }))
      );
      const componente = await crear();
      componente.form.setValue(credenciales);

      componente.iniciarSesion();

      expect(componente.errorLogin()).toBe('No se pudo conectar con el servidor.');
      expect(componente.cargando()).toBe(false);
    });
  });
});