import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Observable } from 'rxjs';
import { afterEach, describe, expect, it } from 'vitest';
import { PreparacionesService } from './preparaciones.service';

describe('PreparacionesService', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.removeItem('token');
  });

  it('envía cada operación al endpoint correcto con el token y devuelve la respuesta', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const servicio = TestBed.inject(PreparacionesService);
    const http = TestBed.inject(HttpTestingController);

    function comprobar(llamada: Observable<unknown>, metodo: string, url: string, cuerpo: unknown = null, token = 'Bearer t') {
      let resultado: unknown;
      llamada.subscribe(valor => (resultado = valor));

      const peticion = http.expectOne(req => req.urlWithParams === url);
      expect(peticion.request.method, url).toBe(metodo);
      expect(peticion.request.body, url).toEqual(cuerpo);
      expect(peticion.request.headers.get('Authorization'), url).toBe(token);
      peticion.flush({ url });

      expect(resultado).toEqual({ url });
    }

    comprobar(servicio.listarPendientes(), 'GET', '/api/preparaciones/pendientes', null, null as never);

    localStorage.setItem('token', 't');
    const base = '/api/preparaciones';
    comprobar(servicio.iniciar(3, 4), 'POST', base, { receta_id: 3, raciones: 4 });
    comprobar(servicio.obtener(12), 'GET', `${base}/12`);
    comprobar(servicio.cambiarRaciones(12, 6), 'PATCH', `${base}/12/raciones`, { raciones: 6 });
    comprobar(servicio.buscarPendiente(3), 'GET', `${base}/pendiente/3`);
    comprobar(servicio.completarPaso(12, 2), 'PATCH', `${base}/12/pasos/2/completar`, {});
    comprobar(servicio.pausar(12), 'PATCH', `${base}/12/pausar`, {});
    comprobar(servicio.reanudar(12), 'PATCH', `${base}/12/reanudar`, {});
    comprobar(servicio.finalizar(12), 'PATCH', `${base}/12/finalizar`, {});
    comprobar(servicio.abandonar(12), 'PATCH', `${base}/12/abandonar`, {});
    comprobar(servicio.eliminar(12), 'DELETE', `${base}/12`);
    comprobar(servicio.listarHistorial(), 'GET', `${base}/historial?pagina=1`);
    comprobar(servicio.listarHistorial(3), 'GET', `${base}/historial?pagina=3`);

    let imagen: Blob | undefined;
    servicio.obtenerImagenPaso(12, 54).subscribe(blob => (imagen = blob));
    const peticion = http.expectOne(`${base}/12/pasos/54/imagen`);
    expect(peticion.request.responseType).toBe('blob');
    peticion.flush(new Blob(['webp']));
    expect(imagen).toBeInstanceOf(Blob);
  });
});
