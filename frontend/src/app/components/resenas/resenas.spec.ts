import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Resenas } from './resenas';
import { Resena } from '../../models/resena';
import { ResenasService } from '../../services/resenas.service';

function resena(cambios: Partial<Resena> = {}): Resena {
  return {
    id: 1, puntuacion: 4, comentario: 'Muy rica', creado_en: '2026-12-01T10:00:00Z',
    usuario_id: 2, nombre_visible: 'Joel', avatar_url: null, ...cambios,
  };
}

function pagina(items: Resena[], total: number, limite = 5) {
  return of({ items, total, pagina: 1, limite, distribucion: [1, 0, 0, 1, 2] });
}

describe('Resenas', () => {
  const servicio = { listar: vi.fn(), guardar: vi.fn(), eliminar: vi.fn() };

  function configurar() {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: ResenasService, useValue: servicio }],
    });
  }

  const preparar = () => {
    vi.resetAllMocks();
    configurar();
    servicio.listar.mockReturnValue(pagina([resena()], 12));
  };
  beforeEach(preparar);

  const limpiar = () => {
    localStorage.clear();
    vi.restoreAllMocks();
  };
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    preparar();
  }

  function iniciarSesion(id = 7) {
    localStorage.setItem('token', 'token-de-prueba');
    localStorage.setItem('token_expira', String(Date.now() + 60_000));
    localStorage.setItem('usuario', JSON.stringify({ id, nombre_visible: 'Ismael' }));
  }

  function crear(autorId: number | null = 9) {
    const fixture = TestBed.createComponent(Resenas);
    fixture.componentRef.setInput('recetaId', 5);
    fixture.componentRef.setInput('autorId', autorId);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('sin sesión carga la primera página, calcula las páginas y cambia de orden y de página y las estrellas, la fecha, los porcentajes y los números de página se calculan bien', () => {
    {
      const componente = crear();

      expect(servicio.listar).toHaveBeenCalledExactlyOnceWith(5, 1, 5, 'recientes');
      expect(componente.usuario()).toBeNull();
      expect(componente.resenas()).toEqual([resena()]);
      expect(componente.totalPaginas()).toBe(3);
      expect(componente.cargando()).toBe(false);

      componente.cambiarOrden('recientes');
      expect(servicio.listar).toHaveBeenCalledTimes(1);

      componente.cambiarOrden('valoradas');
      componente.irAPagina(2);
      expect(servicio.listar).toHaveBeenNthCalledWith(2, 5, 1, 5, 'valoradas');
      expect(servicio.listar).toHaveBeenLastCalledWith(5, 2, 5, 'valoradas');

      servicio.listar.mockReturnValue(throwError(() => new Error('caída')));
      componente.irAPagina(3);
      expect(componente.error()).toBe('No se pudieron cargar las reseñas');
      expect(componente.cargando()).toBe(false);
    }

    reiniciar();

    {
      const componente = crear();

      expect(componente.estrellas(3)).toBe('★★★☆☆');
      expect(componente.fecha('2026-12-01T10:00:00Z')).toBe('1 de diciembre de 2026');
      expect(componente.porcentaje(5)).toBe(17);
      expect(componente.numerosDePagina()).toEqual([1, 2, 3]);

      componente.totalPaginas.set(10);
      componente.pagina.set(4);
      expect(componente.numerosDePagina()).toEqual([1, 2, 3, 4, 5, 0, 10]);
      componente.pagina.set(6);
      expect(componente.numerosDePagina()).toEqual([1, 0, 5, 6, 7, 0, 10]);

      componente.total.set(0);
      expect(componente.porcentaje(5)).toBe(0);
    }
  }, 15_000);

  it('con sesión busca mi reseña página a página y permite editarla y cancelar; el autor y una sesión caducada no la buscan y enviar exige puntuación, guarda y recarga, y muestra el error del servidor o el de sesión caducada', () => {
    {
      iniciarSesion();
      const mia = resena({ id: 3, usuario_id: 7, puntuacion: 5, comentario: null });
      servicio.listar.mockImplementation((_id: number, numero: number, limite: number) =>
        limite === 50
          ? pagina(numero === 1 ? [resena()] : [mia], 60, 50)
          : pagina([resena()], 12)
      );

      const componente = crear();

      expect(servicio.listar).toHaveBeenCalledWith(5, 1, 50);
      expect(servicio.listar).toHaveBeenCalledWith(5, 2, 50);
      expect(componente.miResena()).toEqual(mia);
      expect(componente.miCargada()).toBe(true);

      componente.editar();
      expect(componente.editando()).toBe(true);
      expect(componente.puntuacion()).toBe(5);
      expect(componente.texto()).toBe('');

      componente.cancelarEdicion();
      expect(componente.editando()).toBe(false);
      expect(componente.puntuacion()).toBe(0);

      servicio.listar.mockClear();
      configurar();
      iniciarSesion(9);
      const autor = crear(9);
      expect(autor.esAutor()).toBe(true);
      expect(servicio.listar).toHaveBeenCalledOnce();

      localStorage.setItem('token_expira', String(Date.now() - 1));
      configurar();
      expect(crear().usuario()).toBeNull();
    }

    reiniciar();

    {
      iniciarSesion();
      servicio.listar.mockReturnValue(pagina([], 0));
      const componente = crear();
      const cambio = vi.fn();
      componente.cambio.subscribe(cambio);

      componente.enviar();
      expect(componente.errorForm()).toBe('Elige una puntuación de 1 a 5 estrellas.');
      expect(servicio.guardar).not.toHaveBeenCalled();

      servicio.guardar.mockReturnValue(of({}));
      componente.puntuacion.set(4);
      componente.texto.set('Muy rica');
      componente.enviar();
      expect(servicio.guardar).toHaveBeenCalledWith(5, 4, 'Muy rica');
      expect(componente.enviando()).toBe(false);
      expect(componente.puntuacion()).toBe(0);
      expect(cambio).toHaveBeenCalledOnce();

      servicio.guardar.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'Ya existe' } })));
      componente.puntuacion.set(4);
      componente.enviar();
      expect(componente.errorForm()).toBe('Ya existe');

      servicio.guardar.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
      componente.enviar();
      expect(componente.errorForm()).toBe('No se pudo guardar la reseña.');

      servicio.guardar.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
      componente.enviar();
      expect(componente.errorForm()).toBe('Tu sesión ha caducado. Inicia sesión de nuevo.');
      expect(componente.usuario()).toBeNull();
    }
  }, 15_000);

  it('eliminar pide confirmación, borra mi reseña y avisa si falla', () => {
    iniciarSesion();
    servicio.listar.mockReturnValue(pagina([resena({ usuario_id: 7 })], 1));
    const componente = crear();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);

    componente.eliminar();
    expect(servicio.eliminar).not.toHaveBeenCalled();

    confirmar.mockReturnValue(true);
    servicio.eliminar.mockReturnValue(of(undefined));
    componente.eliminar();
    expect(servicio.eliminar).toHaveBeenCalledWith(5);
    expect(componente.miResena()).toBeNull();

    servicio.eliminar.mockReturnValue(throwError(() => new Error('caída')));
    componente.eliminar();
    expect(componente.error()).toBe('No se pudo borrar la reseña');

    componente.miResena.set(null);
    componente.editar();
    expect(componente.editando()).toBe(false);
  }, 15_000);
});
