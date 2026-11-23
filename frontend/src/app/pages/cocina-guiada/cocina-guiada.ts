import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { Navbar } from '../../components/navbar/navbar';
import { ImagenPaso } from '../../components/imagen-paso/imagen-paso';
import { Preparacion } from '../../models/preparacion';
import { Receta } from '../../models/receta';
import { PreparacionesService } from '../../services/preparaciones.service';
import { RecetasService } from '../../services/recetas.service';
import { forkJoin, map, of, switchMap } from 'rxjs';

@Component({
  selector: 'app-cocina-guiada',
  imports: [Navbar, RouterLink, ImagenPaso],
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

  ngOnInit(): void {
    const parametros = this.route.snapshot.queryParamMap;
    const preparacionId = parametros.get('preparacion');
    const recetaId = parametros.get('receta');

    if (preparacionId !== null && recetaId !== null) {
      this.error.set('El enlace de cocina guiada no es válido.');
      return;
    }

    const identificador = preparacionId ?? recetaId;

    if (identificador === null) return;

    if (
      !/^[1-9]\d*$/.test(identificador) ||
      !Number.isSafeInteger(Number(identificador))
    ) {
      this.error.set('El identificador del enlace no es válido.');
      return;
    }

    this.cargando.set(true);

    if (preparacionId !== null) {
      this.preparacionesService.obtener(Number(preparacionId))
        .pipe(takeUntilDestroyed(this.destruccion))
        .subscribe({
          next: ({ preparacion }) => {
            this.preparacion.set(preparacion);
            this.raciones.set(String(preparacion.raciones));
            this.cargando.set(false);
          },
          error: (err: HttpErrorResponse) => this.falloCarga(err),
        });

      return;
    }

    forkJoin({
      receta: this.recetasService.obtener(Number(recetaId)),
      pendiente: this.preparacionesService.buscarPendiente(Number(recetaId)),
    })
    .pipe(
      switchMap(({ receta, pendiente }) => {
        if (pendiente.preparacion !== null) {
          return this.preparacionesService
            .obtener(pendiente.preparacion.id)
            .pipe(
              map(({ preparacion }) => ({
                receta,
                preparacion,
              }))
            );
        }

        return of({
          receta,
          preparacion: null,
        });
      }),
      takeUntilDestroyed(this.destruccion)
    )
    .subscribe({
      next: ({ receta, preparacion }) => {
        this.receta.set(receta);

        if (preparacion !== null) {
          this.preparacion.set(preparacion);
          this.raciones.set(String(preparacion.raciones));

          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { preparacion: preparacion.id },
            replaceUrl: true,
          });
        } else {
          this.raciones.set(String(receta.raciones));
        }

        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => this.falloCarga(err),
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
}