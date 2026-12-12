import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RecetaDetalle } from '../../pages/receta-detalle/receta-detalle';
import { RecetasService } from '../../services/recetas.service';
import { RecetasGuardadasService } from '../../services/recetas-guardadas.service';
import { AuthService } from '../../services/auth.service';
import { DespensaService } from '../../services/despensa.service';
import { IngredienteReceta, Receta } from '../../models/receta';
import { CompartirReceta } from '../../components/compartir-receta/compartir-receta';

describe('RecetaDetalle', () => {
  const recetas = { obtener: vi.fn() };
  const biblioteca = { guardar: vi.fn(), listar: vi.fn() };
  const auth = { logout: vi.fn(), sesionActiva: vi.fn(), usuarioActual: vi.fn() };
  const router = { navigate: vi.fn() };
  const despensa = { disponibilidadReceta: vi.fn(), anadirFaltanALaCompra: vi.fn() };

  const receta = {
    id: 5,
    raciones: 2,
    nutricion: { por_racion: { kcal: 250, proteinas_g: null, hidratos_g: 10, grasas_g: 5 } },
  } as unknown as Receta;

  function crearComponente() {
    TestBed.configureTestingModule({
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '5' }), fragment: null } } },
        { provide: RecetasService, useValue: recetas },
        { provide: RecetasGuardadasService, useValue: biblioteca },
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
        { provide: DespensaService, useValue: despensa },
      ],
    });
    const componente = TestBed.runInInjectionContext(() => new RecetaDetalle());
    componente.ngOnInit();
    return componente;
  }

  const prepararPrueba = () => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
    recetas.obtener.mockReturnValue(of(receta));
    despensa.disponibilidadReceta.mockReturnValue(of({ recetaId: 5, tieneTodo: true, tiene: [], faltan: [], cobertura: 1 }));
  };
  beforeEach(prepararPrueba);

  const limpiar = () => localStorage.removeItem('token');
  afterEach(limpiar);

  function reiniciar() {
    limpiar();
    vi.clearAllMocks();
    TestBed.resetTestingModule();
    prepararPrueba();
  }

  describe('disponibilidad en la despensa', () => {
    const setas = { id: 30 } as IngredienteReceta;
    const arroz = { id: 20 } as IngredienteReceta;

    it('sin sesión no pide la disponibilidad, con sesión la pide con las raciones de la receta y muestra insignias y lo que falta y "parcial": lo tengo pero no alcanza (60 g de arroz) → insignia naranja con lo que falta, no verde', () => {
      {
        const componente = crearComponente();

        expect(despensa.disponibilidadReceta).not.toHaveBeenCalled();
        expect(componente.disponibilidad()).toBeNull();
      }

      reiniciar();

      {
        localStorage.setItem('token', 'token-de-prueba');
        biblioteca.listar.mockReturnValue(of({ recetas: [] }));
        despensa.disponibilidadReceta.mockReturnValue(of({
          recetaId: 5, tieneTodo: false, tiene: [20], cobertura: 1 / 3,
          faltan: [
            { ingredienteId: 30, nombre: 'setas', cantidad: 200, unidad: 'g' },
            { ingredienteId: 40, nombre: 'caldo', cantidad: 600, unidad: 'ml' },
          ],
        }));

        const componente = crearComponente();

        expect(despensa.disponibilidadReceta).toHaveBeenCalledWith(5, 2);
        expect(componente.estadoIngrediente(arroz)).toBe('completo');
        expect(componente.textoFaltan()).toBe('Te faltan 200 g de setas y 600 ml de caldo');
      }

      reiniciar();

      {
        localStorage.setItem('token', 'token-de-prueba');
        biblioteca.listar.mockReturnValue(of({ recetas: [] }));
        despensa.disponibilidadReceta.mockReturnValue(of({
          recetaId: 5, tieneTodo: false, tiene: [20, 30], cobertura: 0.5,
          faltan: [
            { ingredienteId: 20, nombre: 'arroz', cantidad: 60, unidad: 'g' },
            { ingredienteId: 30, nombre: 'setas', cantidad: 1.5, unidad: 'kg' },
          ],
        }));

        const componente = crearComponente();

        expect(componente.estadoIngrediente(arroz)).toBe('parcial');
        expect(componente.textoFaltaIngrediente(arroz)).toBe('Te faltan 60 g');
        expect(componente.textoFaltaIngrediente(setas)).toBe('Te faltan 1,5 kg');
      }
    }, 15_000);

    it('"no": si no está en mi despensa, o no hay disponibilidad, no lleva insignia y si no falta nada muestra "Tienes todo" y al cambiar las raciones vuelve a pedirla con el nuevo número', () => {
      {
        localStorage.setItem('token', 'token-de-prueba');
        biblioteca.listar.mockReturnValue(of({ recetas: [] }));
        despensa.disponibilidadReceta.mockReturnValue(of({
          recetaId: 5, tieneTodo: false, tiene: [20], cobertura: 0.5,
          faltan: [{ ingredienteId: 30, nombre: 'setas', cantidad: 200, unidad: 'g' }],
        }));

        const componente = crearComponente();
        expect(componente.estadoIngrediente(setas)).toBe('no');

        componente.disponibilidad.set(null);
        expect(componente.estadoIngrediente(arroz)).toBe('no');
      }

      reiniciar();

      {
        localStorage.setItem('token', 'token-de-prueba');
        biblioteca.listar.mockReturnValue(of({ recetas: [] }));
        const componente = crearComponente();

        expect(componente.textoFaltan()).toBe('Tienes todo');

        componente.cambiarRaciones(receta, 2);

        expect(despensa.disponibilidadReceta).toHaveBeenLastCalledWith(5, 4);
      }
    }, 15_000);
  });

  describe('añadir lo que falta a la compra', () => {
    function crearConSesion() {
      localStorage.setItem('token', 'token-de-prueba');
      biblioteca.listar.mockReturnValue(of({ recetas: [] }));
      return crearComponente();
    }

    it('envía el id y las raciones elegidas, desactiva el botón y avisa, un segundo clic (en curso o ya añadida) no vuelve a enviar nada y si falla, muestra el error y se puede volver a intentar', () => {
      {
        despensa.anadirFaltanALaCompra.mockReturnValue(of(2));
        const componente = crearConSesion();
        componente.cambiarRaciones(receta, 1);

        componente.anadirALaCompra(receta);

        expect(despensa.anadirFaltanALaCompra).toHaveBeenCalledExactlyOnceWith(5, 3);
        expect(componente.anadidaALaCompra()).toBe(true);
        expect(componente.anadiendoALaCompra()).toBe(false);
        expect(componente.mensajeCompra()).toBe(
          'Añadido a tu lista. Si regeneras la lista en el planificador, se recalculará.'
        );
      }

      reiniciar();

      {
        const respuesta = new Subject<number>();
        despensa.anadirFaltanALaCompra.mockReturnValue(respuesta);
        const componente = crearConSesion();

        componente.anadirALaCompra(receta);
        componente.anadirALaCompra(receta);
        respuesta.next(1);
        componente.anadirALaCompra(receta);

        expect(despensa.anadirFaltanALaCompra).toHaveBeenCalledOnce();
      }

      reiniciar();

      {
        despensa.anadirFaltanALaCompra.mockReturnValue(throwError(() => new Error('caída')));
        const componente = crearConSesion();

        componente.anadirALaCompra(receta);

        expect(componente.errorCompra()).toBe('No se pudo añadir a la lista de la compra.');
        expect(componente.anadidaALaCompra()).toBe(false);
        expect(componente.anadiendoALaCompra()).toBe(false);
      }
    }, 15_000);
  });

  it('carga la receta de la ruta, deja de mostrar el estado de carga y muestra "–" en los nutrientes sin calcular', () => {
    const componente = crearComponente();
    const [kcal, proteinas] = componente.nutrientes(receta);

    expect(recetas.obtener).toHaveBeenCalledWith(5);
    expect(componente.receta()).toEqual(receta);
    expect(componente.cargando()).toBe(false);
    expect(kcal).toEqual({ etiqueta: 'kcal', texto: '~250' });
    expect(proteinas.texto).toBe('–');
  });

  it('muestra el error correcto si la API responde', () => {
    for (const [status, mensaje] of [
      [404, 'Receta no encontrada'],
      [500, 'No se pudo cargar la receta'],
    ] satisfies [number, string][]) {
      reiniciar();

      recetas.obtener.mockReturnValue(throwError(() => ({ status })));

      const componente = crearComponente();

      expect(componente.error()).toBe(mensaje);
      expect(componente.cargando()).toBe(false);
    }
  }, 15_000);

  it('vuelve a pedir la receta al actualizar la valoración, escala las cantidades al cambiar las raciones sin pasarse de 1 a 100, marca la receta como guardada si ya está en la biblioteca del usuario y redirige al login si se intenta guardar sin sesión', () => {
    {
      const componente = crearComponente();

      componente.actualizarValoracion();

      expect(recetas.obtener).toHaveBeenCalledTimes(2);
    }

    reiniciar();

    {
      const componente = crearComponente();
      const harina = { cantidad: 100, unidad: 'g' } as IngredienteReceta;

      componente.cambiarRaciones(receta, 2);
      expect(componente.cantidad(harina, receta)).toBe('200 g');

      componente.cambiarRaciones(receta, -10);
      expect(componente.raciones(receta)).toBe(1);
      expect(componente.cantidad({ cantidad: null } as IngredienteReceta, receta)).toBe('');
    }

    reiniciar();

    {
      localStorage.setItem('token', 'token-de-prueba');
      biblioteca.listar.mockReturnValue(of({ recetas: [{ id: 5 }] }));

      const componente = crearComponente();

      expect(componente.recetaGuardada()).toBe(true);
    }

    reiniciar();

    {
      const componente = crearComponente();

      componente.guardarEnBiblioteca();

      expect(router.navigate).toHaveBeenCalledWith(['/login']);
      expect(biblioteca.guardar).not.toHaveBeenCalled();
    }
  }, 15_000);

  it('guarda la receta en la biblioteca con sesión iniciada', () => {
    const componente = crearComponente();
    localStorage.setItem('token', 'token-de-prueba');
    biblioteca.guardar.mockReturnValue(of({}));

    componente.guardarEnBiblioteca();

    expect(biblioteca.guardar).toHaveBeenCalledWith(5);
    expect(componente.recetaGuardada()).toBe(true);
    expect(componente.guardandoReceta()).toBe(false);
  });

  it('si guardar responde', () => {
    for (const [status, _accion] of [
      [401, 'cierra la sesión y redirige al login'],
      [409, 'la da por guardada'],
      [500, 'muestra un error'],
    ] satisfies [number, string][]) {
      reiniciar();

      const componente = crearComponente();
      localStorage.setItem('token', 'token-de-prueba');
      biblioteca.guardar.mockReturnValue(throwError(() => ({ status, error: {} })));

      componente.guardarEnBiblioteca();

      expect(auth.logout).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
      expect(componente.recetaGuardada()).toBe(status === 409);
      expect(componente.errorGuardado() !== '').toBe(status === 500);
    }
  }, 15_000);

  it('reconoce al autor, desplaza a las reseñas si la ruta lo pide y sin receta o sin disponibilidad no hace nada y si fallan la disponibilidad o la biblioteca lo indica, y con 401 cierra la sesión', () => {
    {
      const componente = crearComponente();
      componente.receta.set({ ...receta, autor: { id: 7 } } as Receta);
      auth.sesionActiva.mockReturnValue(true);
      auth.usuarioActual.mockReturnValue({ id: '7' });
      expect(componente.esAutor(), 'mismo id').toBe(true);
      auth.usuarioActual.mockReturnValue(null);
      expect(componente.esAutor(), 'sin usuario').toBe(false);

      const scrollIntoView = vi.fn();
      componente.seccionResenas = { nativeElement: { scrollIntoView } } as never;
      TestBed.inject(ActivatedRoute).snapshot.fragment = 'resenas';
      componente.seccionResenas = undefined;
      componente.seccionResenas = { nativeElement: { scrollIntoView } } as never;
      TestBed.tick();
      expect(scrollIntoView, 'desplaza a #resenas').toHaveBeenCalledExactlyOnceWith({ behavior: 'smooth', block: 'start' });

      componente.disponibilidad.set(null);
      expect(componente.textoFaltan(), 'sin disponibilidad').toBe('');
      expect(componente.textoFaltaIngrediente({ id: 20 } as IngredienteReceta), 'sin falta').toBe('');
      expect(componente.cantidad({ cantidad: 2, unidad: null } as IngredienteReceta, receta), 'sin unidad').toBe('2');

      componente.receta.set(null);
      componente.actualizarValoracion();
      componente.guardarEnBiblioteca();
      expect(recetas.obtener, 'sin receta no la vuelve a pedir').toHaveBeenCalledOnce();
      expect(router.navigate, 'sin receta no intenta guardar').not.toHaveBeenCalled();
    }

    reiniciar();

    {
      localStorage.setItem('token', 'token-de-prueba');
      despensa.disponibilidadReceta.mockReturnValue(throwError(() => new Error('caída')));
      biblioteca.listar.mockReturnValue(throwError(() => ({ status: 500 })));
      const componente = crearComponente();
      expect(componente.disponibilidad(), 'disponibilidad fallida').toBeNull();
      expect(componente.errorGuardado(), 'biblioteca caída').toBe('No se pudo comprobar si esta receta está guardada.');

      biblioteca.listar.mockReturnValue(throwError(() => ({ status: 401 })));
      componente.comprobarBiblioteca(5);
      expect(auth.logout, 'sesión caducada').toHaveBeenCalledOnce();
      expect(componente.recetaGuardada(), 'sesión caducada').toBe(false);

      biblioteca.guardar.mockReturnValue(throwError(() => ({ status: 500, error: { error: 'Límite de recetas alcanzado' } })));
      componente.guardarEnBiblioteca();
      expect(componente.errorGuardado(), 'mensaje del servidor').toBe('Límite de recetas alcanzado');

      componente.recetaGuardada.set(true);
      componente.guardarEnBiblioteca();
      expect(biblioteca.guardar, 'ya guardada no se vuelve a enviar').toHaveBeenCalledOnce();
    }
  }, 15_000);
  describe('plantilla', () => {
    const completa = {
      ...receta, titulo: 'Tortilla', descripcion: 'Clásica', imagen_url: '/t.webp', tiempo_preparacion_min: 20,
      dificultad: 'media', valoracion_media: 4.5, num_resenas: 3, creado_en: '2026-11-01T10:00:00Z',
      autor: { id: 3, nombre_visible: 'Ana', avatar_url: '/ana.webp' }, categorias: [{ id: 1, nombre: 'Cenas' }],
      ingredientes: [{ id: 1, nombre: 'huevo', cantidad: 4, unidad: 'ud' }, { id: 2, nombre: 'patata', cantidad: 500, unidad: 'g' },
        { id: 3, nombre: 'sal', cantidad: null, unidad: null }],
      pasos: [{ id: 1, numero: 1, instruccion: 'Batir', temporizador_segundos: 90, imagen_url: null },
        { id: 2, numero: 2, instruccion: 'Cuajar', temporizador_segundos: null, imagen_url: null }],
    } as unknown as Receta;
    const amigo = { id: 4, nombre_usuario: 'luis', nombre_visible: 'Luis', avatar_url: null, amistad_id: 1, aceptado_en: '' };

    it('muestra la receta', () => {
      for (const [_caso, datos, disponible, amigos, preparar, textos] of [
        ['con faltas y siendo autor', completa, { tieneTodo: false, tiene: [1, 2], faltan: [{ ingredienteId: 2, nombre: 'patata', cantidad: 200, unidad: 'g' }] },
          [amigo], (c: RecetaDetalle) => {
            c.recetaGuardada.set(true);
            c.mensajeGuardado.set('Receta guardada');
            c.mensajeCompra.set('Añadido a la compra');
          }, ['Tortilla', 'Clásica', 'Cenas', 'Batir', 'Luis', 'Receta guardada', 'Añadido a la compra']],
        ['sin extras y con todo', { ...completa, imagen_url: null, descripcion: null, num_resenas: 0, categorias: [],
          autor: { id: 8, nombre_visible: 'Eva', avatar_url: null } }, { tieneTodo: true, tiene: [1, 2, 3], faltan: [] },
          [], (c: RecetaDetalle) => {
            c.errorGuardado.set('No se pudo guardar');
            c.errorCompra.set('Sin conexión');
            c.anadidaALaCompra.set(true);
          }, ['Eva', 'Cuajar', 'Añade amigos desde tu perfil', 'No se pudo guardar']],
      ] as const) {
        reiniciar();

        localStorage.setItem('token', 'token-de-prueba');
        localStorage.setItem('usuario', JSON.stringify({ id: 3 }));
        recetas.obtener.mockReturnValue(of(datos));
        despensa.disponibilidadReceta.mockReturnValue(of({ recetaId: 5, cobertura: 0.5, ...disponible }));
        biblioteca.listar.mockReturnValue(of({ recetas: [] }));
        auth.sesionActiva.mockReturnValue(true);
        auth.usuarioActual.mockReturnValue({ id: 3, avatar_url: null });
        TestBed.configureTestingModule({
          providers: [
            provideRouter([]),
            provideHttpClient(),
            provideHttpClientTesting(),
            { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '5' }), fragment: null } } },
            { provide: RecetasService, useValue: recetas },
            { provide: RecetasGuardadasService, useValue: biblioteca },
            { provide: AuthService, useValue: auth },
            { provide: DespensaService, useValue: despensa },
          ],
        });
        const fixture = TestBed.createComponent(RecetaDetalle);
        fixture.detectChanges();
        fixture.debugElement.query(By.directive(CompartirReceta)).componentInstance.alternar();
        TestBed.inject(HttpTestingController).expectOne('/api/social/amigos').flush({ amigos });
        preparar(fixture.componentInstance);
        fixture.detectChanges();

        const contenido = (fixture.nativeElement as HTMLElement).textContent;
        for (const texto of textos) {
          expect(contenido).toContain(texto);
        }
        localStorage.removeItem('usuario');
      }
    }, 15_000);
  });
});
