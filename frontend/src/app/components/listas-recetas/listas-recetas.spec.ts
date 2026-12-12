import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListasRecetas } from './listas-recetas';
import { AuthService } from '../../services/auth.service';
import { RecetasGuardadasService } from '../../services/recetas-guardadas.service';
import { RecetaGuardada } from '../../models/receta-guardada';

describe('ListasRecetas', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem('token');
  });

  it('carga la biblioteca, filtra por estado, cambia estados, quita recetas y trata los errores', () => {
    localStorage.setItem('token', 't');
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
    const listas = TestBed.runInInjectionContext(() => new ListasRecetas());
    const lentejas = { id: 1, titulo: 'Lentejas', estado: 'pendiente' } as RecetaGuardada;
    const guiso = { id: 2, titulo: 'Guiso', estado: 'finalizada' } as RecetaGuardada;

    const peticion = (metodo: string, url: string, cuerpo: unknown = null) => {
      const encontrada = http.expectOne(req => req.method === metodo && req.urlWithParams === url);
      expect(encontrada.request.body, url).toEqual(cuerpo);
      expect(encontrada.request.headers.get('Authorization')).toBe('Bearer t');
      return encontrada;
    };
    const selector = (valor: string) => {
      const elemento = document.createElement('select');
      elemento.innerHTML = '<option value="pendiente"></option><option value="finalizada"></option><option value="otro"></option>';
      elemento.value = valor;
      return { target: elemento } as unknown as Event;
    };

    listas.ngOnInit();
    listas.cargar();
    peticion('GET', '/api/recetas-guardadas').flush({ recetas: [lentejas, guiso] });
    expect([listas.contar('pendiente'), listas.contar('finalizada'), listas.contar('en_preparacion')]).toEqual([1, 1, 0]);
    expect(listas.recetasVisibles()).toEqual([lentejas]);
    listas.seleccionarEstado('finalizada');
    expect(listas.recetasVisibles()).toEqual([guiso]);

    const evento = selector('otro');
    listas.cambiarEstado(lentejas, evento);
    listas.cambiarEstado(lentejas, selector('pendiente'));
    http.expectNone(() => true);
    expect((evento.target as HTMLSelectElement).value).toBe('pendiente');

    listas.cambiarEstado(lentejas, selector('finalizada'));
    listas.cambiarEstado(guiso, selector('pendiente'));
    peticion('PATCH', '/api/recetas-guardadas/1', { estado: 'finalizada' })
      .flush({ guardada: { estado: 'finalizada', actualizado_en: '2026-12-12' } });
    expect([listas.contar('finalizada'), listas.mensaje(), listas.procesando()]).toEqual([2, 'Estado actualizado correctamente.', null]);

    listas.cambiarEstado(guiso, selector('pendiente'));
    peticion('PATCH', '/api/recetas-guardadas/2', { estado: 'pendiente' })
      .flush({ error: 'No está en tu biblioteca.' }, { status: 404, statusText: 'Not Found' });
    expect(listas.error()).toBe('No está en tu biblioteca.');

    vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
    listas.quitar(guiso);
    http.expectNone('/api/recetas-guardadas/2');
    listas.quitar(guiso);
    listas.quitar(lentejas);
    peticion('DELETE', '/api/recetas-guardadas/2').flush(null);
    expect([listas.contar('finalizada'), listas.mensaje()]).toEqual([1, 'Receta quitada de tu biblioteca.']);

    listas.quitar(lentejas);
    peticion('DELETE', '/api/recetas-guardadas/1').flush({}, { status: 500, statusText: 'Error' });
    expect(listas.error()).toBe('No se pudo completar la operación. Inténtalo de nuevo.');

    listas.cargar();
    peticion('GET', '/api/recetas-guardadas').flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(auth.logout).toHaveBeenCalledOnce();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);

    const biblioteca = TestBed.inject(RecetasGuardadasService);
    biblioteca.guardar(5).subscribe();
    peticion('POST', '/api/recetas-guardadas/5', {}).flush({});
    biblioteca.listar('finalizada').subscribe();
    peticion('GET', '/api/recetas-guardadas?estado=finalizada').flush({ recetas: [] });
    http.verify();
  });
});
