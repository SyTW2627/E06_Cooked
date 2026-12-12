import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../services/auth.service';
import { Registro } from './registro';

describe('Registro', () => {
  const authMock = {
    register: vi.fn(),
    login: vi.fn(),
  };

  const valido = {
    nombre_visible: 'Usuario de prueba',
    nombre_usuario: 'usuario_prueba',
    correo: 'prueba@example.com',
    contrasena: 'ClavePrueba1',
    confirmar: 'ClavePrueba1',
  };

  const preparar = () => {
    vi.resetAllMocks();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'registro', component: Registro }]),
        { provide: AuthService, useValue: authMock },
      ],
    });
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  async function crear() {
    const harness = await RouterTestingHarness.create();
    const componente = await harness.navigateByUrl('/registro', Registro);
    await harness.fixture.whenStable();
    return componente;
  }

  // Se llama después de crear() para no interferir con la navegación inicial.
  function espiarNavegacion() {
    return vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  }

  describe('estado inicial', () => {
    it('empieza sin cargar, sin error y con la contraseña oculta y alterna la visibilidad de la contraseña', async () => {
      {
        const componente = await crear();

        expect(componente.mostrarPassword()).toBe(false);
        expect(componente.cargando()).toBe(false);
        expect(componente.errorRegistro()).toBe('');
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
    const casosInvalidos: [string, Partial<typeof valido>][] = [
      ['nombre visible vacío', { nombre_visible: '' }],
      ['nombre visible de más de 100 caracteres', { nombre_visible: 'a'.repeat(101) }],
      ['nombre de usuario demasiado corto', { nombre_usuario: 'ab' }],
      ['nombre de usuario de más de 50 caracteres', { nombre_usuario: 'a'.repeat(51) }],
      ['nombre de usuario con espacios', { nombre_usuario: 'usuario prueba' }],
      ['nombre de usuario con tildes', { nombre_usuario: 'usuário' }],
      ['correo vacío', { correo: '' }],
      ['correo con formato inválido', { correo: 'no-es-un-correo' }],
      ['correo de más de 255 caracteres', { correo: `${'a'.repeat(250)}@example.com` }],
      ['contraseña demasiado corta', { contrasena: '1234', confirmar: '1234' }],
      ['contraseña de más de 18 caracteres', { contrasena: 'a'.repeat(19), confirmar: 'a'.repeat(19) }],
      ['confirmación vacía', { confirmar: '' }],
    ];


    it('detecta que las contraseñas no coinciden y acepta los valores en el límite permitido', async () => {
      {
        const componente = await crear();
        componente.form.setValue({ ...valido, confirmar: 'OtraClave2' });

        expect(componente.form.errors).toEqual({ noCoinciden: true });

        componente.registrar();

        expect(authMock.register).not.toHaveBeenCalled();
      }

      reiniciar();

      {
        const componente = await crear();

        componente.form.setValue({
          nombre_visible: 'a'.repeat(100),
          nombre_usuario: 'a.b_c-' + 'x'.repeat(44), // 50 caracteres con . _ y -
          correo: 'prueba@example.com',
          contrasena: '12345',
          confirmar: '12345',
        });
        expect(componente.form.valid).toBe(true);

        componente.form.patchValue({
          nombre_usuario: 'abc',
          contrasena: 'a'.repeat(18),
          confirmar: 'a'.repeat(18),
        });
        expect(componente.form.valid).toBe(true);
      }
    }, 15_000);
  });

  describe('registro', () => {
    it('envía los datos sin el campo de confirmación y queda cargando, inicia sesión automáticamente tras registrarse y navega al formulario de preferencias y lleva al login si el inicio de sesión automático falla', async () => {
      {
        authMock.register.mockReturnValue(NEVER);
        const componente = await crear();
        componente.form.setValue(valido);
        componente.errorRegistro.set('error anterior');

        componente.registrar();

        expect(authMock.register).toHaveBeenCalledExactlyOnceWith({
          correo: 'prueba@example.com',
          nombre_usuario: 'usuario_prueba',
          nombre_visible: 'Usuario de prueba',
          contrasena: 'ClavePrueba1',
        });
        expect(authMock.login).not.toHaveBeenCalled();
        expect(componente.cargando()).toBe(true);
        expect(componente.errorRegistro()).toBe('');
      }

      reiniciar();

      {
        authMock.register.mockReturnValue(of({}));
        authMock.login.mockReturnValue(of({}));
        const componente = await crear();
        const navegar = espiarNavegacion();
        componente.form.setValue(valido);

        componente.registrar();

        expect(authMock.login).toHaveBeenCalledExactlyOnceWith(
          'prueba@example.com',
          'ClavePrueba1'
        );
        expect(navegar).toHaveBeenCalledExactlyOnceWith(['/registro/preferencias']);
        expect(componente.cargando()).toBe(false);
        expect(componente.errorRegistro()).toBe('');
      }

      reiniciar();

      {
        authMock.register.mockReturnValue(of({}));
        authMock.login.mockReturnValue(
          throwError(() => new HttpErrorResponse({ status: 500 }))
        );
        const componente = await crear();
        const navegar = espiarNavegacion();
        componente.form.setValue(valido);

        componente.registrar();

        expect(navegar).toHaveBeenCalledExactlyOnceWith(['/login']);
        expect(componente.cargando()).toBe(false);
        expect(componente.errorRegistro()).toBe('');
      }
    }, 15_000);

    it('muestra el error del servidor, no inicia sesión y no navega y muestra un mensaje genérico si el servidor no responde', async () => {
      {
        authMock.register.mockReturnValue(
          throwError(
            () =>
              new HttpErrorResponse({
                status: 409,
                error: { error: 'El correo o el nombre de usuario ya están registrados' },
              })
          )
        );
        const componente = await crear();
        const navegar = espiarNavegacion();
        componente.form.setValue(valido);

        componente.registrar();

        expect(componente.errorRegistro()).toBe(
          'El correo o el nombre de usuario ya están registrados'
        );
        expect(componente.cargando()).toBe(false);
        expect(authMock.login).not.toHaveBeenCalled();
        expect(navegar).not.toHaveBeenCalled();
      }

      reiniciar();

      {
        authMock.register.mockReturnValue(
          throwError(() => new HttpErrorResponse({ status: 0, error: null }))
        );
        const componente = await crear();
        componente.form.setValue(valido);

        componente.registrar();

        expect(componente.errorRegistro()).toBe('No se pudo conectar con el servidor.');
        expect(componente.cargando()).toBe(false);
      }
    }, 15_000);
  });
});