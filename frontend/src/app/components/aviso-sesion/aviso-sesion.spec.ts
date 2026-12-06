import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AvisoSesion } from './aviso-sesion';
import { AuthService } from '../../services/auth.service';

describe('AvisoSesion', () => {
  const auth = {
    segundosRestantesSesion: vi.fn(),
    sesionActiva: vi.fn(),
    sincronizarSesion: vi.fn(),
    renovarSesion: vi.fn(),
    logout: vi.fn(),
  };
  const router = { url: '/recetas', navigate: vi.fn() };

  function crear() {
    const fixture = TestBed.createComponent(AvisoSesion);
    return { fixture, componente: fixture.componentInstance };
  }

  const avanzar = (milisegundos: number) => vi.advanceTimersByTime(milisegundos);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    vi.resetAllMocks();
    TestBed.resetTestingModule();

    auth.segundosRestantesSesion.mockReturnValue(null);
    auth.sesionActiva.mockReturnValue(true);
    router.url = '/recetas';
    router.navigate.mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('revisión inicial', () => {
    it('empieza sin aviso, sin caducar, sin renovar y sin error', () => {
      const { componente } = crear();

      expect(componente.mostrarAviso()).toBe(false);
      expect(componente.caducada()).toBe(false);
      expect(componente.renovando()).toBe(false);
      expect(componente.error()).toBe('');
    });

    it('sin sesión (null) no muestra aviso ni cierra la sesión', () => {
      auth.segundosRestantesSesion.mockReturnValue(null);

      const { componente } = crear();

      expect(componente.mostrarAviso()).toBe(false);
      expect(componente.caducada()).toBe(false);
      expect(auth.logout).not.toHaveBeenCalled();
    });

    it.each([
      [3600, false],
      [400, false],
      [301, false],
      [300, true],
      [120, true],
      [1, true],
    ])('con %i segundos restantes el aviso es %s', (segundos, visible) => {
      auth.segundosRestantesSesion.mockReturnValue(segundos);

      const { componente } = crear();

      expect(componente.mostrarAviso()).toBe(visible);
      expect(componente.caducada()).toBe(false);
      expect(auth.logout).not.toHaveBeenCalled();
    });

    it('con 0 segundos cierra la sesión y marca la sesión como caducada', () => {
      auth.segundosRestantesSesion.mockReturnValue(0);

      const { componente } = crear();

      expect(auth.logout).toHaveBeenCalledOnce();
      expect(componente.caducada()).toBe(true);
      expect(componente.mostrarAviso()).toBe(false);
      expect(componente.error()).toBe('');
    });

    it('al caducar borra el error anterior', () => {
      auth.segundosRestantesSesion.mockReturnValue(200);
      const { componente } = crear();
      componente.error.set('error anterior');

      auth.segundosRestantesSesion.mockReturnValue(0);
      avanzar(1000);

      expect(componente.error()).toBe('');
    });
  });

  describe('revisión periódica', () => {
    it('revisa la sesión cada segundo', () => {
      crear();
      expect(auth.segundosRestantesSesion).toHaveBeenCalledTimes(1);

      avanzar(1000);
      expect(auth.segundosRestantesSesion).toHaveBeenCalledTimes(2);

      avanzar(3000);
      expect(auth.segundosRestantesSesion).toHaveBeenCalledTimes(5);
    });

    it('muestra el aviso cuando el tiempo baja de 5 minutos', () => {
      auth.segundosRestantesSesion.mockReturnValue(301);
      const { componente } = crear();
      expect(componente.mostrarAviso()).toBe(false);

      auth.segundosRestantesSesion.mockReturnValue(300);
      avanzar(1000);

      expect(componente.mostrarAviso()).toBe(true);
    });

    it('al llegar a 0 cierra la sesión y marca la sesión como caducada', () => {
      auth.segundosRestantesSesion.mockReturnValue(5);
      const { componente } = crear();

      auth.segundosRestantesSesion.mockReturnValue(0);
      avanzar(1000);

      expect(auth.logout).toHaveBeenCalledOnce();
      expect(componente.caducada()).toBe(true);
      expect(componente.mostrarAviso()).toBe(false);
    });

    it('si la sesión vuelve a tener tiempo, quita la marca de caducada', () => {
      auth.segundosRestantesSesion.mockReturnValue(0);
      const { componente } = crear();
      expect(componente.caducada()).toBe(true);

      auth.segundosRestantesSesion.mockReturnValue(200);
      avanzar(1000);

      expect(componente.caducada()).toBe(false);
      expect(componente.mostrarAviso()).toBe(true);
    });

    it('oculta el aviso si la sesión desaparece', () => {
      auth.segundosRestantesSesion.mockReturnValue(100);
      const { componente } = crear();
      expect(componente.mostrarAviso()).toBe(true);

      auth.segundosRestantesSesion.mockReturnValue(null);
      avanzar(1000);

      expect(componente.mostrarAviso()).toBe(false);
    });
  });

  describe('eventos del navegador', () => {
    it('revisa la sesión al volver a la pestaña', () => {
      crear();
      auth.segundosRestantesSesion.mockClear();

      document.dispatchEvent(new Event('visibilitychange'));

      expect(auth.segundosRestantesSesion).toHaveBeenCalledOnce();
      expect(auth.sincronizarSesion).not.toHaveBeenCalled();
    });

    it('sincroniza y revisa la sesión cuando cambia el almacenamiento', () => {
      const { componente } = crear();
      auth.segundosRestantesSesion.mockReturnValue(100);

      window.dispatchEvent(new Event('storage'));

      expect(auth.sincronizarSesion).toHaveBeenCalledOnce();
      expect(componente.mostrarAviso()).toBe(true);
      expect(auth.sincronizarSesion.mock.invocationCallOrder[0]).toBeLessThan(
        auth.segundosRestantesSesion.mock.invocationCallOrder.at(-1) as number
      );
    });
  });

  describe('al destruir el componente', () => {
    it('para el intervalo', () => {
      const { fixture } = crear();

      fixture.destroy();
      auth.segundosRestantesSesion.mockClear();
      avanzar(5000);

      expect(vi.getTimerCount()).toBe(0);
      expect(auth.segundosRestantesSesion).not.toHaveBeenCalled();
    });

    it('deja de escuchar la visibilidad de la pestaña y el almacenamiento', () => {
      const { fixture } = crear();

      fixture.destroy();
      auth.segundosRestantesSesion.mockClear();
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('storage'));

      expect(auth.segundosRestantesSesion).not.toHaveBeenCalled();
      expect(auth.sincronizarSesion).not.toHaveBeenCalled();
    });
  });

  describe('continuar', () => {
    it('no hace nada si ya se está renovando', () => {
      auth.renovarSesion.mockReturnValue(NEVER);
      const { componente } = crear();
      componente.continuar();

      componente.continuar();

      expect(auth.renovarSesion).toHaveBeenCalledOnce();
    });

    it('sin sesión activa marca la sesión como caducada sin renovar', () => {
      auth.sesionActiva.mockReturnValue(false);
      const { componente } = crear();

      componente.continuar();

      expect(auth.renovarSesion).not.toHaveBeenCalled();
      expect(auth.logout).toHaveBeenCalledOnce();
      expect(componente.caducada()).toBe(true);
    });

    it('queda renovando mientras espera y borra el error anterior', () => {
      auth.renovarSesion.mockReturnValue(NEVER);
      const { componente } = crear();
      componente.error.set('error anterior');

      componente.continuar();

      expect(componente.renovando()).toBe(true);
      expect(componente.error()).toBe('');
    });

    it('al renovar vuelve a revisar la sesión y oculta el aviso', () => {
      auth.segundosRestantesSesion.mockReturnValue(100);
      auth.renovarSesion.mockReturnValue(of({}));
      const { componente } = crear();
      expect(componente.mostrarAviso()).toBe(true);

      auth.segundosRestantesSesion.mockReturnValue(3000);
      componente.continuar();

      expect(componente.mostrarAviso()).toBe(false);
      expect(componente.renovando()).toBe(false);
    });

    it('si el servidor responde 401 marca la sesión como caducada', () => {
      auth.renovarSesion.mockReturnValue(throwError(() => ({ status: 401 })));
      const { componente } = crear();

      componente.continuar();

      expect(auth.logout).toHaveBeenCalledOnce();
      expect(componente.caducada()).toBe(true);
      expect(componente.renovando()).toBe(false);
    });

    it('si hay otro error y la sesión sigue activa permite reintentar', () => {
      auth.renovarSesion.mockReturnValue(throwError(() => ({ status: 500 })));
      const { componente } = crear();

      componente.continuar();

      expect(componente.error()).toBe(
        'No se pudo renovar la sesión. Puedes volver a intentarlo.'
      );
      expect(componente.caducada()).toBe(false);
      expect(auth.logout).not.toHaveBeenCalled();
      expect(componente.renovando()).toBe(false);
    });

    it('si hay otro error pero la sesión ya no está activa la marca como caducada', () => {
      auth.sesionActiva.mockReturnValueOnce(true).mockReturnValue(false);
      auth.renovarSesion.mockReturnValue(throwError(() => ({ status: 500 })));
      const { componente } = crear();

      componente.continuar();

      expect(componente.caducada()).toBe(true);
      expect(componente.error()).toBe('');
      expect(auth.logout).toHaveBeenCalledOnce();
    });
  });

  describe('iniciarSesion', () => {
    it('cierra la sesión y navega al login guardando la ruta actual', () => {
      router.url = '/planificador';
      auth.segundosRestantesSesion.mockReturnValue(100);
      const { componente } = crear();

      componente.iniciarSesion();

      expect(auth.logout).toHaveBeenCalledOnce();
      expect(router.navigate).toHaveBeenCalledExactlyOnceWith(['/login'], {
        queryParams: { returnUrl: '/planificador' },
      });
      expect(auth.logout.mock.invocationCallOrder[0]).toBeLessThan(
        router.navigate.mock.invocationCallOrder[0]
      );
    });

    it('conserva la query string de la ruta actual', () => {
      router.url = '/recetas?q=gazpacho';
      const { componente } = crear();

      componente.iniciarSesion();

      expect(router.navigate).toHaveBeenCalledWith(['/login'], {
        queryParams: { returnUrl: '/recetas?q=gazpacho' },
      });
    });

    it.each(['/login', '/login?returnUrl=%2Frecetas'])(
      'si ya está en %s vuelve a la raíz tras iniciar sesión',
      (url) => {
        router.url = url;
        const { componente } = crear();

        componente.iniciarSesion();

        expect(router.navigate).toHaveBeenCalledWith(['/login'], {
          queryParams: { returnUrl: '/' },
        });
      }
    );

    it('oculta el aviso y la marca de caducada', () => {
      auth.segundosRestantesSesion.mockReturnValue(0);
      const { componente } = crear();
      expect(componente.caducada()).toBe(true);
      componente.mostrarAviso.set(true);

      componente.iniciarSesion();

      expect(componente.caducada()).toBe(false);
      expect(componente.mostrarAviso()).toBe(false);
    });
  });
});