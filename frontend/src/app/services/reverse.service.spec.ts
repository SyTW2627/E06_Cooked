import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';

import { ReverseService } from './reverse.service';
import {
  SolicitudReverse,
  RecomendacionReverse,
} from '../models/reverse';

describe('ReverseService', () => {
  let service: ReverseService;
  let httpMock: HttpTestingController;

  const url = '/api/reverse/recomendaciones';

  const solicitud: SolicitudReverse = {
    objetivos: {
      kcal_racion: 500,
      proteinas_racion: 40,
    },
    limite: 6,
  };

  const receta: RecomendacionReverse = {
    recetaId: 41,
    puntuacion: 0.74,
    afinidad: 51,
    similitudNutricional: 84,
    compatibilidad: 74,
    motivo: 'Coincide con tus preferencias',
    titulo: 'Arroz con pollo y verduras',
    imagen_url: '/api/recetas/41/imagen',
    dificultad: 'media',
    tiempo_preparacion_min: 50,
    valoracion_media: 3.25,
    num_resenas: 4,
    kcal_racion: 564,
    proteinas_racion: 30.8,
    hidratos_racion: 74.8,
    grasas_racion: 14.9,
    azucares_racion: 5.7,
  };

  const preparar = () => {
    localStorage.removeItem('token');

    TestBed.configureTestingModule({
      providers: [
        ReverseService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(ReverseService);
    httpMock = TestBed.inject(HttpTestingController);
  };
  beforeEach(preparar);

  const limpiar = () => {
    httpMock.verify();
    localStorage.removeItem('token');
  };
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  it('debe crear el servicio, debe enviar una petición POST con los objetivos, debe incluir el token de autenticación, no debe incluir autorización si no existe token y debe devolver las recomendaciones recibidas', () => {

        expect(service).toBeTruthy();

    reiniciar();

    {

          service.obtener(solicitud).subscribe();

          const req = httpMock.expectOne(url);

          expect(req.request.method).toBe('POST');
          expect(req.request.body).toEqual(solicitud);

          req.flush({ recomendaciones: [] });
    }

    reiniciar();

    {

          localStorage.setItem('token', 'token-prueba');

          service.obtener(solicitud).subscribe();

          const req = httpMock.expectOne(url);

          expect(req.request.headers.get('Authorization'))
            .toBe('Bearer token-prueba');

          req.flush({ recomendaciones: [] });
    }

    reiniciar();

    {

          service.obtener(solicitud).subscribe();

          const req = httpMock.expectOne(url);

          expect(req.request.headers.has('Authorization')).toBe(false);

          req.flush({ recomendaciones: [] });
    }

    reiniciar();

    {

          service.obtener(solicitud).subscribe((resultado) => {
            expect(resultado).toEqual([receta]);
          });

          const req = httpMock.expectOne(url);

          req.flush({ recomendaciones: [receta] });
    }
  }, 15_000);

  it('debe enviar correctamente los filtros nutricionales, debe devolver una lista vacía si no hay recomendaciones y debe propagar los errores del backend', () => {
    {

          const solicitudConFiltros: SolicitudReverse = {
            objetivos: {
              proteinas_racion: 40,
            },
            filtros: {
              kcalMax: 550,
              grasasMax: 20,
              tiempoMax: 45,
            },
            limite: 3,
          };

          service.obtener(solicitudConFiltros).subscribe();

          const req = httpMock.expectOne(url);

          expect(req.request.body).toEqual(solicitudConFiltros);

          req.flush({ recomendaciones: [] });
    }

    reiniciar();

    {

          service.obtener(solicitud).subscribe((resultado) => {
            expect(resultado).toEqual([]);
          });

          const req = httpMock.expectOne(url);

          req.flush({ recomendaciones: [] });
    }

    reiniciar();

    {

          service.obtener(solicitud).subscribe({
            next: () => {
              throw new Error('No debería devolver recomendaciones');
            },
            error: (error) => {
              expect(error.status).toBe(500);
            },
          });

          const req = httpMock.expectOne(url);

          req.flush(
            { error: 'Error interno del servidor' },
            {
              status: 500,
              statusText: 'Internal Server Error',
            },
          );
    }
  }, 15_000);
});