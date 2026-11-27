import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { Navbar } from '../../components/navbar/navbar';
import { ImagenPaso } from '../../components/imagen-paso/imagen-paso';
import { TemporizadorPaso } from '../../components/temporizador-paso/temporizador-paso';
import { Preparacion, ResumenPreparacion,  ResumenHistorialPreparacion, RespuestaHistorialPreparaciones,} from '../../models/preparacion';
import { Receta } from '../../models/receta';
import { PreparacionesService } from '../../services/preparaciones.service';
import { RecetasService } from '../../services/recetas.service';

import {
  Observable,
  catchError,
  forkJoin,
  map,
  of,
  switchMap,
  tap,
} from 'rxjs';

interface VistaCocina {
  receta: Receta | null;
  preparacion: Preparacion | null;
  pendientes: ResumenPreparacion[];
  historial?: RespuestaHistorialPreparaciones;
}

@Component({
  selector: 'app-cocina-guiada',
  imports: [Navbar, RouterLink, ImagenPaso, TemporizadorPaso],
  templateUrl: './cocina-guiada.html',
  styleUrl: './cocina-guiada.scss',
})
export class CocinaGuiada implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destruccion = inject(DestroyRef);
  private preparacionesService = inject(PreparacionesService);
  private recetasService = inject(RecetasService);

  receta = signal<Receta | null>(null);
  preparacion = signal<Preparacion | null>(null);

  raciones = signal('2');
  cargando = signal(false);
  guardando = signal(false);
  error = signal('');
  aviso = signal('');
  pendientes = signal<ResumenPreparacion[]>([]);
  temporizadorBloqueado = signal(true);
  revisionTemporizador = signal(0);

  historial = signal<ResumenHistorialPreparacion[]>([]);
  paginaHistorial = signal(1);
  totalHistorial = signal(0);

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(
        tap(() => {
          this.cargando.set(true);
          this.error.set('');
          this.aviso.set('');
          this.receta.set(null);
          this.preparacion.set(null);
          this.pendientes.set([]);
          this.numeroPasoSeleccionado.set(null);
          this.temporizadorBloqueado.set(true);
        }),

        switchMap(parametros => {
          const preparacionId = parametros.get('preparacion');
          const recetaId = parametros.get('receta');

          if (preparacionId !== null && recetaId !== null) {
            this.error.set('El enlace de cocina guiada no es válido.');
            return of(null);
          }

          const identificador = preparacionId ?? recetaId;

          if (
            identificador !== null &&
            (
              !/^[1-9]\d*$/.test(identificador) ||
              !Number.isSafeInteger(Number(identificador))
            )
          ) {
            this.error.set('El identificador del enlace no es válido.');
            return of(null);
          }

          let peticion: Observable<VistaCocina>;

          if (identificador === null) {
            const textoPagina =
              parametros.get('pagina_historial') ?? '1';

            const pagina = Number(textoPagina);

            if (
              !/^[1-9]\d*$/.test(textoPagina) ||
              !Number.isSafeInteger(pagina) ||
              pagina > 1000000
            ) {
              this.error.set('La página del historial no es válida.');
              return of(null);
            }

            peticion = forkJoin({
              pendientes: this.preparacionesService.listarPendientes(),
              historial: this.preparacionesService.listarHistorial(pagina),
            }).pipe(
              map(({ pendientes, historial }) => ({
                receta: null,
                preparacion: null,
                pendientes: pendientes.preparaciones,
                historial,
              }))
            );
          } else if (preparacionId !== null) {
            peticion = this.preparacionesService
              .obtener(Number(preparacionId))
              .pipe(
                map(({ preparacion }) => ({
                  receta: null,
                  preparacion,
                  pendientes: [],
                }))
              );
          } else {
            peticion = forkJoin({
              receta: this.recetasService.obtener(Number(recetaId)),
              pendiente: this.preparacionesService.buscarPendiente(
                Number(recetaId)
              ),
            }).pipe(
              switchMap(({ receta, pendiente }) => {
                if (pendiente.preparacion !== null) {
                  return this.preparacionesService
                    .obtener(pendiente.preparacion.id)
                    .pipe(
                      map(({ preparacion }) => ({
                        receta,
                        preparacion,
                        pendientes: [],
                      }))
                    );
                }

                return of({
                  receta,
                  preparacion: null,
                  pendientes: [],
                });
              })
            );
          }

          return peticion.pipe(
            catchError((err: HttpErrorResponse) => {
              this.falloCarga(err);
              return of(null);
            })
          );
        }),

        takeUntilDestroyed(this.destruccion)
      )
      .subscribe(vista => {
        this.cargando.set(false);

        if (vista === null) return;

        this.receta.set(vista.receta);
        this.preparacion.set(vista.preparacion);
        this.pendientes.set(vista.pendientes);
        if (vista.historial) {
          this.historial.set(vista.historial.preparaciones);
          this.paginaHistorial.set(vista.historial.pagina);
          this.totalHistorial.set(vista.historial.total);
        }
        if (vista.preparacion !== null) {
          this.raciones.set(String(vista.preparacion.raciones));
        } else if (vista.receta !== null) {
          this.raciones.set(String(vista.receta.raciones));
        }
      });
  }

  private falloCarga(err: HttpErrorResponse): void {
    this.cargando.set(false);
    this.error.set(
      err.status === 401
        ? 'Tu sesión ha caducado. Inicia sesión de nuevo.'
        : err.error?.error ?? 'No se pudieron cargar los datos.'
    );
  }

  private validarRaciones(): number | null {
    const texto = this.raciones().trim();
    const valor = Number(texto);

    if (
      texto === '' ||
      !Number.isInteger(valor) ||
      valor < 1 ||
      valor > 100
    ) {
      this.error.set('Introduce un número de raciones entre 1 y 100.');
      return null;
    }

    return valor;
  }

  iniciar(): void {
    const receta = this.receta();

    if (!receta || this.guardando() || this.preparacion()) return;

    this.error.set('');
    this.aviso.set('');

    const raciones = this.validarRaciones();
    if (raciones === null) return;

    this.guardando.set(true);

    this.preparacionesService.iniciar(receta.id, raciones)
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: ({ preparacion }) => {
          this.preparacion.set(preparacion);
          this.raciones.set(String(preparacion.raciones));
          this.guardando.set(false);
          this.aviso.set('Preparación iniciada correctamente.');

          // Permite recuperar esta preparación al recargar la página.
          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { preparacion: preparacion.id },
            replaceUrl: true,
          });
        },
        error: (err: HttpErrorResponse) => {
          this.guardando.set(false);
          this.error.set(
            err.error?.error ?? 'No se pudo iniciar la preparación.'
          );
        },
      });
  }

  guardarRaciones(evento: Event): void {
    evento.preventDefault();

    const preparacion = this.preparacion();

    if (
      !preparacion ||
      this.guardando() ||
      !['en_curso', 'pausada'].includes(preparacion.estado)
    ) {
      return;
    }

    this.error.set('');
    this.aviso.set('');

    const raciones = this.validarRaciones();
    if (raciones === null) return;

    this.guardando.set(true);

    this.preparacionesService.cambiarRaciones(preparacion.id, raciones)
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: ({ preparacion: actualizada }) => {
          this.preparacion.set(actualizada);
          this.raciones.set(String(actualizada.raciones));
          this.guardando.set(false);
          this.aviso.set('Raciones actualizadas correctamente.');
        },
        error: (err: HttpErrorResponse) => {
          this.guardando.set(false);
          this.error.set(
            err.error?.error ?? 'No se pudieron actualizar las raciones.'
          );
        },
      });
  }

  cantidadAjustada(
    cantidad: number | null,
    racionesOriginales: number
  ): number | null {
    if (cantidad === null) return null;

    const elegidas = Number(this.raciones());

    if (
      !Number.isInteger(elegidas) ||
      elegidas < 1 ||
      elegidas > 100
    ) {
      return null;
    }

    return Number(cantidad) * elegidas / racionesOriginales;
  }

  mostrarCantidad(cantidad: number | null): string {
    if (cantidad === null) return 'Al gusto';

    return new Intl.NumberFormat('es-ES', {
      maximumFractionDigits: 4,
    }).format(cantidad);
  }

  // Devuelve true si todos los pasos de la preparación están completados.
  pasosTerminados(): boolean {
    const preparacion = this.preparacion();

    return preparacion !== null
      && preparacion.pasos.length > 0
      && preparacion.pasos.every((paso) => paso.completado_en !== null);
  }

  // Marca el paso actual como completado y actualiza la preparación.
  completarPasoActual(): void {
    const preparacion = this.preparacion();

    if (
      !preparacion ||
      this.guardando() ||
      preparacion.estado !== 'en_curso'
    ) {
      return;
    }

    const paso = preparacion.pasos.find(
      (actual) => actual.numero === preparacion.paso_actual
    );

    if (!paso || paso.completado_en !== null) return;

    this.error.set('');
    this.aviso.set('');
    this.guardando.set(true);

    this.preparacionesService
      .completarPaso(preparacion.id, paso.numero)
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: ({ preparacion: actualizada }) => {
          this.preparacion.set(actualizada);
          this.raciones.set(String(actualizada.raciones));
          this.guardando.set(false);
          this.numeroPasoSeleccionado.set(null);

          this.aviso.set(
            this.pasosTerminados()
              ? 'Has completado todos los pasos.'
              : `Paso completado. Continúa con el paso ${actualizada.paso_actual}.`
          );
        },
        error: (err: HttpErrorResponse) => {
          this.guardando.set(false);
          this.error.set(
            err.error?.error ?? 'No se pudo completar el paso.'
          );
        },
      });
  }

  // Número del paso seleccionado por el usuario. Si es null, se muestra el paso actual.
  numeroPasoSeleccionado = signal<number | null>(null);

  pasoSeleccionado() {
    const preparacion = this.preparacion();
    if (!preparacion) return null;

    const numero =
      this.numeroPasoSeleccionado() ?? preparacion.paso_actual;

    return preparacion.pasos.find((paso) => paso.numero === numero)
      ?? null;
  }

  seleccionarPaso(numero: number): void {
    if (this.guardando()) return;

    const existe = this.preparacion()?.pasos.some(
      (paso) => paso.numero === numero
    );

    if (existe) {
      this.numeroPasoSeleccionado.set(numero);
    }
  }

  volverAlPasoActual(): void {
    this.numeroPasoSeleccionado.set(null);
  }
  // Permite pausar o reanudar la preparación según su estado actual.
  pausarPreparacion(): void {
    this.cambiarEstadoPreparacion('pausar');
  }

  reanudarPreparacion(): void {
    this.cambiarEstadoPreparacion('reanudar');
  }

  private cambiarEstadoPreparacion(
    accion: 'pausar' | 'reanudar'
  ): void {
    const preparacion = this.preparacion();

    if (!preparacion || this.guardando()) {
      return;
    }

    const estadoNecesario =
      accion === 'pausar' ? 'en_curso' : 'pausada';

    if (preparacion.estado !== estadoNecesario) {
      return;
    }

    this.error.set('');
    this.aviso.set('');
    this.guardando.set(true);

    const peticion =
      accion === 'pausar'
        ? this.preparacionesService.pausar(preparacion.id)
        : this.preparacionesService.reanudar(preparacion.id);

    peticion
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: ({ preparacion: actualizada }) => {
          this.preparacion.set(actualizada);
          this.guardando.set(false);

          // Solicita de nuevo el estado del temporizador visible.
          this.temporizadorBloqueado.set(true);
          this.revisionTemporizador.update(valor => valor + 1);

          this.aviso.set(
            accion === 'pausar'
              ? 'Preparación pausada. Tu progreso está guardado.'
              : 'Preparación reanudada.'
          );
        },

        error: (err: HttpErrorResponse) => {
          this.guardando.set(false);

          this.error.set(
            err.status === 401
              ? 'Tu sesión ha caducado. Vuelve a iniciar sesión.'
              : err.error?.error ??
                'No se pudo cambiar el estado de la preparación.'
          );
        },
      });
  }

  // Devuelve el número total de páginas del historial, considerando 10 preparaciones por página.
  totalPaginasHistorial(): number {
    return Math.max(1, Math.ceil(this.totalHistorial() / 10));
  }

  mostrarFecha(fecha: string | null): string {
    if (!fecha) return '';

    return new Intl.DateTimeFormat('es-ES', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(fecha));
  }

  finalizarPreparacion(): void {
    if (!this.pasosTerminados()) return;

    this.cerrarPreparacion('finalizar');
  }

  abandonarPreparacion(): void {
    if (this.guardando()) return;

    const aceptado = window.confirm(
      '¿Quieres abandonar esta preparación? ' +
      'Se detendrán sus temporizadores y se conservará en el historial. ' +
      'No podrás reanudarla, pero podrás empezar otra.'
    );

    if (aceptado) {
      this.cerrarPreparacion('abandonar');
    }
  }

  private cerrarPreparacion(
    accion: 'finalizar' | 'abandonar'
  ): void {
    const preparacion = this.preparacion();

    if (
      !preparacion ||
      this.guardando() ||
      !['en_curso', 'pausada'].includes(preparacion.estado)
    ) {
      return;
    }

    this.error.set('');
    this.aviso.set('');
    this.guardando.set(true);

    const peticion =
      accion === 'finalizar'
        ? this.preparacionesService.finalizar(preparacion.id)
        : this.preparacionesService.abandonar(preparacion.id);

    peticion
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: ({ preparacion: actualizada }) => {
          this.preparacion.set(actualizada);
          this.receta.set(null);
          this.guardando.set(false);
          this.revisionTemporizador.update(valor => valor + 1);

          this.aviso.set(
            accion === 'finalizar'
              ? 'Preparación finalizada y guardada en el historial.'
              : 'Preparación abandonada. Puedes comenzar otra.'
          );

          // Permite recargar la preparación cerrada aunque se hubiera
          // accedido inicialmente con el parámetro de receta.
          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { preparacion: actualizada.id },
            replaceUrl: true,
          });
        },

        error: (err: HttpErrorResponse) => {
          this.guardando.set(false);

          this.error.set(
            err.status === 401
              ? 'Tu sesión ha caducado. Vuelve a iniciar sesión.'
              : err.error?.error ??
                'No se pudo cerrar la preparación.'
          );
        },
      });
  }

  eliminarPreparacion(): void {
    const preparacion = this.preparacion();

    if (
      !preparacion ||
      this.guardando() ||
      !['finalizada', 'abandonada'].includes(preparacion.estado)
    ) {
      return;
    }

    const aceptado = window.confirm(
      `¿Eliminar definitivamente la preparación «${preparacion.titulo}»? ` +
      'Se borrarán su progreso y sus imágenes guardadas. ' +
      'La receta original se conservará.'
    );

    if (!aceptado) return;

    this.error.set('');
    this.aviso.set('');
    this.guardando.set(true);

    this.preparacionesService.eliminar(preparacion.id)
      .pipe(takeUntilDestroyed(this.destruccion))
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.preparacion.set(null);
          this.receta.set(null);

          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: {},
            replaceUrl: true,
          });
        },

        error: (err: HttpErrorResponse) => {
          this.guardando.set(false);

          this.error.set(
            err.status === 401
              ? 'Tu sesión ha caducado. Vuelve a iniciar sesión.'
              : err.error?.error ??
                'No se pudo eliminar la preparación.'
          );
        },
      });
  }

}