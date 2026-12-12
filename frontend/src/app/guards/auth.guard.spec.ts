import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../services/auth.service';
import { authGuard } from './auth.guard';

describe('authGuard', () => {
  const authSimulado = {
    sesionActiva: vi.fn(),
    logout: vi.fn(),
  };

  const preparar = () => {
    vi.resetAllMocks();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: authSimulado,
        },
      ],
    });
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  function ejecutarGuard(url: string) {
    return TestBed.runInInjectionContext(() =>
      authGuard(
        {} as ActivatedRouteSnapshot,
        { url } as RouterStateSnapshot
      )
    );
  }

  it('permite acceder cuando la sesión está activa, redirige al login y limpia la sesión cuando no está activa y conserva la URL completa solicitada al redirigir', () => {
    {
      authSimulado.sesionActiva.mockReturnValue(true);

      const resultado = ejecutarGuard('/perfil');

      expect(resultado).toBe(true);
      expect(authSimulado.logout).not.toHaveBeenCalled();
    }

    reiniciar();

    {
      authSimulado.sesionActiva.mockReturnValue(false);

      const resultado = ejecutarGuard('/perfil');

      expect(authSimulado.logout).toHaveBeenCalledTimes(1);
      expect(resultado).toBeInstanceOf(UrlTree);

      const router = TestBed.inject(Router);
      const destino = resultado as UrlTree;

      expect(router.serializeUrl(destino).split('?')[0])
        .toBe('/login');
      expect(destino.queryParams['returnUrl']).toBe('/perfil');
    }

    reiniciar();

    {
      authSimulado.sesionActiva.mockReturnValue(false);

      const url = '/recetas/nueva?categoria=2';
      const resultado = ejecutarGuard(url);

      expect(resultado).toBeInstanceOf(UrlTree);

      const destino = resultado as UrlTree;

      expect(destino.queryParams['returnUrl']).toBe(url);
    }
  }, 15_000);
});