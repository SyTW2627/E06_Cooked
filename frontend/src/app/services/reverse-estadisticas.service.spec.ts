import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';

import {
  ReverseEstadisticasService,
} from './reverse-estadisticas.service';

import {
  EstadisticasReverse,
  PeriodoEstadisticas,
} from '../models/reverse-estadisticas';

describe('ReverseEstadisticasService', () => {

  let service: ReverseEstadisticasService;
  let httpMock: HttpTestingController;

  const url = '/api/reverse/estadisticas';

  const medias = {
    kcal_racion: 428,
    proteinas_racion: 12.15,
    hidratos_racion: 56.7,
    grasas_racion: 17.75,
    azucares_racion: 4.25,
  };

  const preparar = () => {
    localStorage.removeItem('token');

    TestBed.configureTestingModule({
      providers: [
        ReverseEstadisticasService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(
      ReverseEstadisticasService
    );

    httpMock = TestBed.inject(
      HttpTestingController
    );
  };
  beforeEach(preparar);

  const limpiar = () => {
    httpMock?.verify();
    localStorage.removeItem('token');
  };
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  it('obtiene estadísticas autenticadas para ambos periodos y el predeterminado y propaga los errores devueltos por el backend', () => {
    expect(service).toBeTruthy();

    localStorage.setItem('token', 'token-prueba');

    const periodos: (
      PeriodoEstadisticas | undefined
    )[] = [undefined, '7', 'all'];

    for (const periodo of periodos) {

      const esperado = periodo ?? '7';

      const estadisticas: EstadisticasReverse = {
        periodo: esperado,
        preparaciones_totales: 2,
        preparaciones_analizadas: 2,
        medias,
        evolucion: [
          {
            fecha: esperado === 'all'
              ? '2026-12-01'
              : '2026-12-07',
            preparaciones: 2,
            ...medias,
          },
        ],
      };

      let resultado: EstadisticasReverse | undefined;

      service.obtenerEstadisticas(periodo)
        .subscribe(datos => {
          resultado = datos;
        });

      const req = httpMock.expectOne(
        `${url}?periodo=${esperado}`
      );

      expect(req.request.method).toBe('GET');

      expect(
        req.request.headers.get('Authorization')
      ).toBe('Bearer token-prueba');

      req.flush({ estadisticas });

      expect(resultado).toEqual(estadisticas);
    }

    reiniciar();

    {
      localStorage.setItem('token', 'token-prueba');

      let estadoError: number | undefined;

      service.obtenerEstadisticas('all').subscribe({
        next: () => {
          throw new Error(
            'No debería devolver estadísticas'
          );
        },

        error: error => {
          estadoError = error.status;
        },
      });

      const req = httpMock.expectOne(
        `${url}?periodo=all`
      );

      req.flush(
        { error: 'Error interno del servidor' },
        {
          status: 500,
          statusText: 'Internal Server Error',
        }
      );

      expect(estadoError).toBe(500);
    }
  }, 15_000);
});