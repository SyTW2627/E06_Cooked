import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PanelSocial } from './panel-social';
import { AuthService } from '../../services/auth.service';
import { Amigo, Solicitud, UsuarioBusqueda } from '../../models/social';

describe('PanelSocial', () => {
  afterEach(() => vi.restoreAllMocks());

  it('busca usuarios, gestiona solicitudes, amistades y recetas recibidas y trata los errores', () => {
    const auth = { logout: vi.fn() };
    const router = { navigate: vi.fn(() => Promise.resolve(true)) };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const panel = TestBed.runInInjectionContext(() => new PanelSocial());
    const avisos = vi.fn();
    panel.amistadesActualizadas.subscribe(avisos);

    const peticion = (metodo: string, url: string, cuerpo: unknown = null) => {
      const encontrada = http.expectOne(req => req.method === metodo && req.urlWithParams === url);
      expect(encontrada.request.body, url).toEqual(cuerpo);
      return encontrada;
    };
    const refrescar = (pagina = 1) => {
      peticion('GET', '/api/social/amigos').flush({ amigos: [] });
      peticion('GET', '/api/social/solicitudes').flush({ recibidas: [], enviadas: [] });
      peticion('GET', `/api/social/recetas-compartidas?pagina=${pagina}`).flush({ recibidas: [], total: 25, pagina, total_paginas: 3 });
    };
    const fallar = (req: ReturnType<typeof peticion>, status: number, error: object | null = null) =>
      req.flush(error, { status, statusText: 'Error' });

    panel.ngOnInit();
    panel.actualizar();
    refrescar();
    expect([panel.totalRecetas(), panel.totalPaginasRecetas(), avisos.mock.calls.length]).toEqual([25, 3, 1]);

    panel.cambiarVista('buscar');
    expect(panel.vista()).toBe('buscar');
    panel.textoBusqueda.setValue(' a ');
    panel.buscarUsuarios();
    expect(panel.errorBusqueda()).toBe('Introduce entre 2 y 100 caracteres.');

    const ana = { id: 2, nombre_visible: 'Ana', relacion: 'ninguna' } as UsuarioBusqueda;
    panel.textoBusqueda.setValue(' ana ');
    panel.buscarUsuarios();
    panel.buscarUsuarios();
    peticion('GET', '/api/social/usuarios?q=ana').flush({ usuarios: [ana] });
    expect([panel.resultados(), panel.busquedaRealizada(), panel.buscando()]).toEqual([[ana], true, false]);
    panel.buscarUsuarios();
    fallar(peticion('GET', '/api/social/usuarios?q=ana'), 500);
    expect(panel.errorBusqueda()).toBe('No se pudo completar la búsqueda.');
    panel.buscarUsuarios();
    fallar(peticion('GET', '/api/social/usuarios?q=ana'), 401);
    expect(auth.logout).toHaveBeenCalledOnce();

    panel.enviarSolicitud({ ...ana, relacion: 'amigo' });
    http.expectNone('/api/social/solicitudes');
    panel.enviarSolicitud(ana);
    panel.aceptarSolicitud({ id: 4 } as Solicitud);
    peticion('POST', '/api/social/solicitudes', { destinatario_id: 2 }).flush({});
    expect([panel.mensaje(), panel.resultados()]).toEqual(['Solicitud enviada a Ana.', []]);
    refrescar();

    const solicitud = { id: 4, nombre_visible: 'Luis', direccion: 'recibida' } as Solicitud;
    panel.aceptarSolicitud(solicitud);
    peticion('PATCH', '/api/social/solicitudes/4/aceptar', {}).flush({});
    expect(panel.mensaje()).toBe('Ahora eres amigo de Luis.');
    refrescar();

    panel.eliminarSolicitud(solicitud);
    peticion('DELETE', '/api/social/solicitudes/4').flush(null);
    expect(panel.mensaje()).toBe('Solicitud rechazada.');
    refrescar();
    panel.eliminarSolicitud({ ...solicitud, direccion: 'enviada' });
    fallar(peticion('DELETE', '/api/social/solicitudes/4'), 404, { error: 'La solicitud ya no existe.' });
    expect(panel.error()).toBe('La solicitud ya no existe.');

    const amigo = { amistad_id: 9, nombre_visible: 'Eva' } as Amigo;
    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    panel.eliminarAmigo(amigo);
    http.expectNone('/api/social/amigos/9');
    panel.eliminarAmigo(amigo);
    peticion('DELETE', '/api/social/amigos/9').flush(null);
    expect(panel.mensaje()).toBe('Amistad eliminada.');
    panel.eliminarAmigo(amigo);
    refrescar();

    panel.cambiarPaginaRecetas(0);
    panel.cambiarPaginaRecetas(4);
    panel.cambiarPaginaRecetas(2);
    refrescar(2);
    expect(panel.paginaRecetas()).toBe(2);

    panel.quitarRecetaRecibida({ id: 7 } as never);
    fallar(peticion('DELETE', '/api/social/recetas-compartidas/7'), 500, {});
    expect(panel.error()).toBe('No se pudo completar la operación. Pulsa Actualizar para reintentar.');
    panel.actualizar();
    fallar(peticion('GET', '/api/social/amigos'), 401);
    http.match(() => true);
    expect(auth.logout).toHaveBeenCalledTimes(2);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);

    const imagen = document.createElement('img');
    imagen.src = '/foto-rota.webp';
    panel.usarAvatarPredeterminado({ target: imagen } as unknown as Event);
    panel.usarAvatarPredeterminado({ target: imagen } as unknown as Event);
    expect(imagen.getAttribute('src')).toBe('/images/avatar-default.svg');
    http.verify();
  });
});
