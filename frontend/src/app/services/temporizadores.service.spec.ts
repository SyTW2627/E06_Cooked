import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { TemporizadoresService } from './temporizadores.service';

describe('TemporizadoresService', () => {
  afterEach(() => localStorage.removeItem('token'));

  it('consulta, inicia, pausa y amplía el temporizador de un paso', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const servicio = TestBed.inject(TemporizadoresService);
    const http = TestBed.inject(HttpTestingController);
    const url = '/api/preparaciones/12/pasos/54/temporizador';
    const recibidas: unknown[] = [];

    const operaciones = [
      { llamada: () => servicio.obtener(12, 54), metodo: 'GET', ruta: url, cuerpo: null },
      { llamada: () => servicio.iniciar(12, 54), metodo: 'PATCH', ruta: `${url}/iniciar`, cuerpo: {} },
      { llamada: () => servicio.pausar(12, 54), metodo: 'PATCH', ruta: `${url}/pausar`, cuerpo: {} },
      { llamada: () => servicio.ampliar(12, 54, 2), metodo: 'PATCH', ruta: `${url}/ampliar`, cuerpo: { minutos: 2 } },
    ];

    operaciones.forEach(({ llamada, metodo, ruta, cuerpo }, indice) => {
      if (indice === 1) localStorage.setItem('token', 't');
      llamada().subscribe(valor => recibidas.push(valor));

      const peticion = http.expectOne(ruta);
      expect(peticion.request.method, ruta).toBe(metodo);
      expect(peticion.request.body, ruta).toEqual(cuerpo);
      expect(peticion.request.headers.get('Authorization'), ruta).toBe(indice === 0 ? null : 'Bearer t');
      peticion.flush({ indice });
    });

    expect(recibidas).toEqual([0, 1, 2, 3].map(indice => ({ indice })));
    http.verify();
  });
});
