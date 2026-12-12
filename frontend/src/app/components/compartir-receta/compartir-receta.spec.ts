import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { CompartirReceta } from './compartir-receta';
import { AuthService } from '../../services/auth.service';

describe('CompartirReceta', () => {
  it('abre la lista de amigos, comparte la receta y redirige o avisa ante los errores', () => {
    const auth = { sesionActiva: vi.fn(() => false), logout: vi.fn() };
    const router = { navigate: vi.fn(() => Promise.resolve(true)), url: '/recetas/3' };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CompartirReceta);
    fixture.componentRef.setInput('recetaId', 3);
    const compartir = fixture.componentInstance;
    const ana = { id: 2, nombre_visible: 'Ana' };

    const amigos = () => http.expectOne(req => req.method === 'GET' && req.url === '/api/social/amigos');
    const envio = () => {
      const req = http.expectOne(peticion => peticion.method === 'POST' && peticion.url === '/api/social/recetas-compartidas');
      expect(req.request.body).toEqual({ receptor_id: 2, receta_id: 3 });
      return req;
    };
    const redirecciones = () => router.navigate.mock.calls.length;

    compartir.alternar();
    compartir.compartir();
    expect(auth.logout).toHaveBeenCalledTimes(2);
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/recetas/3' } });

    auth.sesionActiva.mockReturnValue(true);
    compartir.alternar();
    expect(compartir.abierto()).toBe(true);
    amigos().flush({}, { status: 500, statusText: 'Error' });
    expect(compartir.error()).toBe('No se pudieron cargar tus amigos.');
    compartir.cargarAmigos();
    compartir.cargarAmigos();
    amigos().flush({ amigos: [ana] });
    expect(compartir.amigos()).toEqual([ana]);

    compartir.compartir();
    expect(compartir.error()).toBe('Selecciona un amigo.');

    compartir.receptor.set('2');
    compartir.compartir();
    compartir.alternar();
    compartir.compartir();
    envio().flush({ envio: { id: 1 } });
    expect([compartir.mensaje(), compartir.abierto(), compartir.receptor(), compartir.enviando()])
      .toEqual(['Receta compartida con Ana.', false, '', false]);

    compartir.alternar();
    amigos().flush({ amigos: [ana] });
    expect([compartir.abierto(), compartir.mensaje()]).toEqual([true, '']);
    compartir.receptor.set('2');
    compartir.compartir();
    envio().flush({ error: 'Solo puedes compartir recetas con tus amigos.' }, { status: 403, statusText: 'Forbidden' });
    expect(compartir.error()).toBe('Solo puedes compartir recetas con tus amigos.');

    const antes = redirecciones();
    compartir.compartir();
    envio().flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(redirecciones()).toBe(antes + 1);

    compartir.alternar();
    expect(compartir.abierto()).toBe(false);
    http.verify();
  }, 15_000);
});
