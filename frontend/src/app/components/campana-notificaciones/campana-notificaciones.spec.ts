import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CampanaNotificaciones } from './campana-notificaciones';
import { NotificacionesService } from '../../services/notificaciones.service';
import { AuthService } from '../../services/auth.service';
import { Notificacion } from '../../models/notificacion';

@Component({ template: '' })
class PaginaVacia {}

function aviso(cambios: Partial<Notificacion> = {}): Notificacion {
  return {
    tipo: 'resena', id: 1, fecha: '2026-12-01T10:00:00Z', receta_id: 5,
    receta_titulo: 'Gazpacho', usuario_id: 2, nombre_visible: 'Joel',
    avatar_url: null, leida: false, ...cambios,
  };
}

describe('CampanaNotificaciones', () => {
  const servicio = { listar: vi.fn(), contarNoLeidas: vi.fn(), marcarLeidas: vi.fn() };
  const auth = { sesionActiva: vi.fn() };

  const preparar = () => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: PaginaVacia }]),
        { provide: NotificacionesService, useValue: servicio },
        { provide: AuthService, useValue: auth },
      ],
    });
    auth.sesionActiva.mockReturnValue(true);
    servicio.contarNoLeidas.mockReturnValue(of({ total: 2 }));
    servicio.marcarLeidas.mockReturnValue(of(undefined));
  };
  beforeEach(preparar);

  function reiniciar() {
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  function crear() {
    const fixture = TestBed.createComponent(CampanaNotificaciones);
    fixture.detectChanges();
    return fixture;
  }

  const html = (fixture: ReturnType<typeof crear>) => fixture.nativeElement as HTMLElement;
  const boton = (fixture: ReturnType<typeof crear>) =>
    html(fixture).querySelector<HTMLButtonElement>('.campana__boton')!;

  function abrir(lista: Notificacion[]) {
    servicio.listar.mockReturnValue(of({ notificaciones: lista }));
    const fixture = crear();
    boton(fixture).click();
    fixture.detectChanges();
    return fixture;
  }

  describe('contador', () => {
    it('al crearse pide las no leídas y las muestra, con 0 no leídas no muestra el contador y si falla la petición no muestra el contador', () => {
      {
        const fixture = crear();

        expect(servicio.contarNoLeidas).toHaveBeenCalledOnce();
        expect(html(fixture).querySelector('.campana__contador')?.textContent?.trim()).toBe('2');
        expect(boton(fixture).getAttribute('aria-label')).toBe('Notificaciones (2 sin leer)');
      }

      reiniciar();

      {
        servicio.contarNoLeidas.mockReturnValue(of({ total: 0 }));

        const fixture = crear();

        expect(html(fixture).querySelector('.campana__contador')).toBeNull();
        expect(boton(fixture).getAttribute('aria-label')).toBe('Notificaciones');
      }

      reiniciar();

      servicio.contarNoLeidas.mockReturnValue(throwError(() => new Error('500')));

      expect(html(crear()).querySelector('.campana__contador')).toBeNull();
    }, 15_000);

    it('sin sesión no pide nada ni muestra la campana', () => {
      auth.sesionActiva.mockReturnValue(false);

      const fixture = crear();

      expect(servicio.contarNoLeidas).not.toHaveBeenCalled();
      expect(html(fixture).querySelector('.campana__boton')).toBeNull();
    }, 15_000);
  });

  describe('al abrir', () => {
    it('pide la lista, marca todo como leído, quita el contador y al pulsar otra vez se cierra, si todas estaban leídas no vuelve a marcarlas y resalta las nuevas', () => {
      {
        const fixture = abrir([aviso()]);

        expect(servicio.listar).toHaveBeenCalledOnce();
        expect(servicio.marcarLeidas).toHaveBeenCalledOnce();
        expect(html(fixture).querySelector('.campana__contador')).toBeNull();
        expect(boton(fixture).getAttribute('aria-expanded')).toBe('true');

        boton(fixture).click();
        fixture.detectChanges();

        expect(html(fixture).querySelector('.campana__desplegable')).toBeNull();
      }

      reiniciar();

      abrir([aviso({ leida: true })]);

      expect(servicio.marcarLeidas).not.toHaveBeenCalled();

      reiniciar();

      {
        const fixture = abrir([aviso({ id: 1 }), aviso({ id: 2, leida: true })]);

        const items = html(fixture).querySelectorAll('.campana__item');
        expect(items[0].classList).toContain('campana__item--nueva');
        expect(items[1].classList).not.toContain('campana__item--nueva');
      }
    }, 15_000);

    it('sin avisos muestra un mensaje y si falla la lista muestra un error y no marca nada', () => {
      {
        const fixture = abrir([]);

        expect(html(fixture).textContent).toContain('No tienes notificaciones.');
      }

      reiniciar();

      {
        servicio.listar.mockReturnValue(throwError(() => new Error('500')));
        const fixture = crear();

        boton(fixture).click();
        fixture.detectChanges();

        expect(html(fixture).textContent).toContain('No se pudieron cargar las notificaciones.');
        expect(servicio.marcarLeidas).not.toHaveBeenCalled();
      }
    }, 15_000);
  });

  describe('texto y enlace de cada tipo', () => {
    it('', () => {
      for (const [notificacion, texto, enlace] of [
        [aviso(), 'Joel ha reseñado «Gazpacho»', '/recetas/5'],
        [aviso({ tipo: 'solicitud', receta_id: null, receta_titulo: null }),
          'Joel te ha enviado una solicitud de amistad', '/perfil'],
        [aviso({ tipo: 'receta_compartida' }), 'Joel te ha compartido «Gazpacho»', '/recetas/5'],
      ] satisfies [Notificacion, string, string][]) {
        reiniciar();

        const fixture = abrir([notificacion]);

        const a = html(fixture).querySelector<HTMLAnchorElement>('.campana__item a')!;
        expect(a.textContent).toContain(texto);
        expect(a.getAttribute('href')).toBe(enlace);
      }
    }, 15_000);
  });

  describe('cerrar', () => {
    it('con Escape, al pulsar fuera y al elegir una notificación', () => {
      {
        const fixture = abrir([aviso()]);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        fixture.detectChanges();

        expect(html(fixture).querySelector('.campana__desplegable')).toBeNull();
      }

      reiniciar();

      {
        const fixture = abrir([aviso()]);

        document.body.click();
        fixture.detectChanges();

        expect(html(fixture).querySelector('.campana__desplegable')).toBeNull();
      }

      reiniciar();

      {
        const fixture = abrir([aviso()]);

        html(fixture).querySelector<HTMLAnchorElement>('.campana__item a')!.click();
        fixture.detectChanges();

        expect(html(fixture).querySelector('.campana__desplegable')).toBeNull();
      }
    }, 15_000);
  });
});
