import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../services/auth.service';
import { RecuperarPassword } from './recuperar-password';

describe('RecuperarPassword', () => {
  const authMock = {
    solicitarRecuperacion: vi.fn(),
  };

  const preparar = () => {
    vi.resetAllMocks();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'recuperar-password', component: RecuperarPassword },
        ]),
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
    const componente = await harness.navigateByUrl(
      '/recuperar-password',
      RecuperarPassword
    );
    await harness.fixture.whenStable();
    return componente;
  }

  it('empieza sin cargar, sin enviar y sin error', async () => {
    const componente = await crear();

    expect(componente.cargando()).toBe(false);
    expect(componente.enviado()).toBe(false);
    expect(componente.errorEnvio()).toBe('');
    expect(componente.form.getRawValue()).toEqual({ correo: '' });
  });

  it('no llama al servidor con un correo', async () => {
    for (const [_caso, correo] of [
      ['vacío', ''],
      ['con formato inválido', 'no-es-un-correo'],
    ]) {
      reiniciar();

      const componente = await crear();
      componente.form.setValue({ correo });

      componente.enviar();

      expect(authMock.solicitarRecuperacion).not.toHaveBeenCalled();
      expect(componente.form.controls.correo.touched).toBe(true);
      expect(componente.cargando()).toBe(false);
      expect(componente.enviado()).toBe(false);
    }
  }, 15_000);

  it('envía el correo y queda cargando mientras espera, marca la solicitud como enviada cuando el servidor responde, muestra el error del servidor y deja de cargar y muestra un mensaje genérico si el servidor no responde', async () => {
    {
      authMock.solicitarRecuperacion.mockReturnValue(NEVER);
      const componente = await crear();
      componente.form.setValue({ correo: 'prueba@example.com' });
      componente.errorEnvio.set('error anterior');

      componente.enviar();

      expect(authMock.solicitarRecuperacion).toHaveBeenCalledExactlyOnceWith(
        'prueba@example.com'
      );
      expect(componente.cargando()).toBe(true);
      expect(componente.enviado()).toBe(false);
      expect(componente.errorEnvio()).toBe('');
    }

    reiniciar();

    {
      authMock.solicitarRecuperacion.mockReturnValue(of({}));
      const componente = await crear();
      componente.form.setValue({ correo: 'prueba@example.com' });

      componente.enviar();

      expect(componente.enviado()).toBe(true);
      expect(componente.cargando()).toBe(false);
      expect(componente.errorEnvio()).toBe('');
    }

    reiniciar();

    {
      authMock.solicitarRecuperacion.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: { error: 'Introduce un correo válido.' },
            })
        )
      );
      const componente = await crear();
      componente.form.setValue({ correo: 'prueba@example.com' });

      componente.enviar();

      expect(componente.errorEnvio()).toBe('Introduce un correo válido.');
      expect(componente.cargando()).toBe(false);
      expect(componente.enviado()).toBe(false);
    }

    reiniciar();

    {
      authMock.solicitarRecuperacion.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 0, error: null }))
      );
      const componente = await crear();
      componente.form.setValue({ correo: 'prueba@example.com' });

      componente.enviar();

      expect(componente.errorEnvio()).toBe('No se pudo conectar con el servidor.');
      expect(componente.cargando()).toBe(false);
      expect(componente.enviado()).toBe(false);
    }
  }, 15_000);
});