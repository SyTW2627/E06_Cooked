import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../services/auth.service';
import { RestablecerPassword } from './restablecer-password';

describe('RestablecerPassword', () => {
  const authMock = {
    restablecerPassword: vi.fn(),
  };

  // 64 caracteres hexadecimales en minúscula, como el token real.
  const tokenValido = 'a1b2c3d4'.repeat(8);

  const valido = {
    contrasena: 'NuevaClave1',
    confirmar: 'NuevaClave1',
  };

  const preparar = () => {
    vi.resetAllMocks();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'restablecer-password', component: RestablecerPassword },
        ]),
        { provide: AuthService, useValue: authMock },
      ],
    });
  };
  beforeEach(preparar);

  const limpiar = () => {
    vi.useRealTimers();
  };
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  // El token se lee al construir el componente, así que la URL se fija al crearlo.
  async function crear(token: string | null = tokenValido) {
    const url = token === null
      ? '/restablecer-password'
      : `/restablecer-password?token=${token}`;

    const harness = await RouterTestingHarness.create();
    const componente = await harness.navigateByUrl(url, RestablecerPassword);
    await harness.fixture.whenStable();
    return componente;
  }

  // Se llama después de crear() para no interferir con la navegación inicial.
  function espiarNavegacion() {
    return vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  }

  describe('token del enlace', () => {
    it('lee un token válido de la URL', async () => {
      const componente = await crear();

      expect(componente.token).toBe(tokenValido);
      expect(componente.tokenValido).toBe(true);
    });

    it('marca el token como no válido si', async () => {
      for (const [_caso, token] of [
        ['no hay token', null],
        ['es demasiado corto', 'abc123'],
        ['es demasiado largo', 'a'.repeat(65)],
        ['tiene caracteres no hexadecimales', 'g'.repeat(64)],
        ['tiene mayúsculas', 'A'.repeat(64)],
      ] satisfies [string, string | null][]) {
        reiniciar();

        const componente = await crear(token);

        expect(componente.tokenValido).toBe(false);
      }
    }, 15_000);

    it('usa una cadena vacía si no hay token', async () => {
      const componente = await crear(null);

      expect(componente.token).toBe('');
    });
  });

  describe('estado inicial', () => {
    it('empieza sin cargar, sin completar y sin error y alterna la visibilidad de la contraseña', async () => {
      {
        const componente = await crear();

        expect(componente.mostrarPassword()).toBe(false);
        expect(componente.cargando()).toBe(false);
        expect(componente.completado()).toBe(false);
        expect(componente.errorEnvio()).toBe('');
        expect(componente.form.valid).toBe(false);
      }

      reiniciar();

      {
        const componente = await crear();

        componente.alternarPassword();
        expect(componente.mostrarPassword()).toBe(true);

        componente.alternarPassword();
        expect(componente.mostrarPassword()).toBe(false);
      }
    }, 15_000);
  });

  describe('validación del formulario', () => {
    const casosInvalidos: [string, typeof valido][] = [
      ['contraseña vacía', { contrasena: '', confirmar: '' }],
      ['contraseña demasiado corta', { contrasena: '1234', confirmar: '1234' }],
      [
        'contraseña de más de 18 caracteres',
        { contrasena: 'a'.repeat(19), confirmar: 'a'.repeat(19) },
      ],
      ['confirmación vacía', { contrasena: 'NuevaClave1', confirmar: '' }],
      ['contraseñas que no coinciden', { contrasena: 'NuevaClave1', confirmar: 'OtraClave2' }],
    ];

    it('no llama al servidor con', async () => {
      for (const [_caso, valores] of casosInvalidos) {
        reiniciar();

        const componente = await crear();
        componente.form.setValue(valores);

        componente.enviar();

        expect(authMock.restablecerPassword).not.toHaveBeenCalled();
        expect(componente.cargando()).toBe(false);
        expect(componente.form.controls.contrasena.touched).toBe(true);
      }
    }, 15_000);

    it('detecta que las contraseñas no coinciden', async () => {
      const componente = await crear();
      componente.form.setValue({ contrasena: 'NuevaClave1', confirmar: 'OtraClave2' });

      expect(componente.form.errors).toEqual({ noCoinciden: true });
    });

    it('acepta una contraseña de caracteres', async () => {
      for (const longitud of [5, 18]) {
        reiniciar();

        const componente = await crear();
        const contrasena = 'a'.repeat(longitud);

        componente.form.setValue({ contrasena, confirmar: contrasena });

        expect(componente.form.valid).toBe(true);
      }
    }, 15_000);
  });

  describe('envío', () => {
    it('envía el token y la nueva contraseña, y queda cargando, marca el proceso como completado y redirige al login tras 2,5 segundos, muestra el error del servidor y no redirige y muestra un mensaje genérico si el servidor no responde', async () => {
      {
        authMock.restablecerPassword.mockReturnValue(NEVER);
        const componente = await crear();
        componente.form.setValue(valido);
        componente.errorEnvio.set('error anterior');

        componente.enviar();

        expect(authMock.restablecerPassword).toHaveBeenCalledExactlyOnceWith(
          tokenValido,
          'NuevaClave1'
        );
        expect(componente.cargando()).toBe(true);
        expect(componente.completado()).toBe(false);
        expect(componente.errorEnvio()).toBe('');
      }

      reiniciar();

      {
        authMock.restablecerPassword.mockReturnValue(of({}));
        const componente = await crear();
        const navegar = espiarNavegacion();
        componente.form.setValue(valido);
        vi.useFakeTimers();

        componente.enviar();

        expect(componente.completado()).toBe(true);
        expect(componente.cargando()).toBe(false);
        expect(navegar).not.toHaveBeenCalled();

        vi.advanceTimersByTime(2499);
        expect(navegar).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1);
        expect(navegar).toHaveBeenCalledExactlyOnceWith(['/login']);
      }

      reiniciar();

      {
        authMock.restablecerPassword.mockReturnValue(
          throwError(
            () =>
              new HttpErrorResponse({
                status: 400,
                error: { error: 'El enlace no es válido o ha caducado.' },
              })
          )
        );
        const componente = await crear();
        const navegar = espiarNavegacion();
        componente.form.setValue(valido);
        vi.useFakeTimers();

        componente.enviar();
        vi.advanceTimersByTime(10_000);

        expect(componente.errorEnvio()).toBe('El enlace no es válido o ha caducado.');
        expect(componente.cargando()).toBe(false);
        expect(componente.completado()).toBe(false);
        expect(navegar).not.toHaveBeenCalled();
      }

      reiniciar();

      {
        authMock.restablecerPassword.mockReturnValue(
          throwError(() => new HttpErrorResponse({ status: 0, error: null }))
        );
        const componente = await crear();
        componente.form.setValue(valido);

        componente.enviar();

        expect(componente.errorEnvio()).toBe('No se pudo conectar con el servidor.');
        expect(componente.cargando()).toBe(false);
        expect(componente.completado()).toBe(false);
      }
    }, 15_000);
  });
});