import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { RecetasGuardadasService } from '../../services/recetas-guardadas.service';
import { AuthService } from '../../services/auth.service';

import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';


import {
  EstadoReceta,
  RecetaGuardada,
} from '../../models/receta-guardada';


@Component({
  selector: 'app-listas-recetas',
  imports: [RouterLink],
  templateUrl: './listas-recetas.html',
  styleUrl: './listas-recetas.scss',
})
export class ListasRecetas implements OnInit {
  private readonly biblioteca = inject(RecetasGuardadasService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destruccion = inject(DestroyRef);

  readonly estados: { valor: EstadoReceta; etiqueta: string }[] = [
    { valor: 'pendiente', etiqueta: 'Pendientes' },
    { valor: 'en_preparacion', etiqueta: 'En preparación' },
    { valor: 'finalizada', etiqueta: 'Finalizadas' },
  ];

  readonly recetas = signal<RecetaGuardada[]>([]);
  readonly estadoActivo = signal<EstadoReceta>('pendiente');
  readonly cargando = signal(false);
  readonly procesando = signal<number | null>(null);
  readonly error = signal('');
  readonly mensaje = signal('');

  readonly recetasVisibles = computed(() =>
    this.recetas().filter(
      receta => receta.estado === this.estadoActivo()
    )
  );

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    if (this.cargando() || this.procesando() !== null) {
      return;
    }

    this.cargando.set(true);
    this.error.set('');

    this.biblioteca.listar()
      .pipe(
        takeUntilDestroyed(this.destruccion),
        finalize(() => this.cargando.set(false))
      )
      .subscribe({
        next: respuesta => {
          this.recetas.set(respuesta.recetas);
        },
        error: (error: HttpErrorResponse) => {
          this.mostrarError(error);
        },
      });
  }

  seleccionarEstado(estado: EstadoReceta): void {
    this.estadoActivo.set(estado);
    this.mensaje.set('');
  }

  contar(estado: EstadoReceta): number {
    return this.recetas().filter(
      receta => receta.estado === estado
    ).length;
  }

  cambiarEstado(receta: RecetaGuardada, evento: Event): void {
    const selector = evento.target as HTMLSelectElement;
    const estado = selector.value;

    // Conservamos el valor anterior hasta que la API confirme el cambio.
    selector.value = receta.estado;

    if (
      !this.esEstadoValido(estado) ||
      estado === receta.estado ||
      this.cargando() ||
      this.procesando() !== null
    ) {
      return;
    }

    this.procesando.set(receta.id);
    this.error.set('');
    this.mensaje.set('');

    this.biblioteca.cambiarEstado(receta.id, estado)
      .pipe(
        takeUntilDestroyed(this.destruccion),
        finalize(() => this.procesando.set(null))
      )
      .subscribe({
        next: respuesta => {
          this.recetas.update(recetas =>
            recetas.map(actual =>
              actual.id === receta.id
                ? {
                    ...actual,
                    estado: respuesta.guardada.estado,
                    estado_actualizado_en:
                      respuesta.guardada.actualizado_en,
                  }
                : actual
            )
          );

          this.mensaje.set('Estado actualizado correctamente.');
        },
        error: (error: HttpErrorResponse) => {
          this.mostrarError(error);
        },
      });
  }

  quitar(receta: RecetaGuardada): void {
    if (this.cargando() || this.procesando() !== null) {
      return;
    }

    if (!window.confirm(`¿Quitar "${receta.titulo}" de tu biblioteca?`)) {
      return;
    }

    this.procesando.set(receta.id);
    this.error.set('');
    this.mensaje.set('');

    this.biblioteca.quitar(receta.id)
      .pipe(
        takeUntilDestroyed(this.destruccion),
        finalize(() => this.procesando.set(null))
      )
      .subscribe({
        next: () => {
          this.recetas.update(recetas =>
            recetas.filter(actual => actual.id !== receta.id)
          );

          this.mensaje.set('Receta quitada de tu biblioteca.');
        },
        error: (error: HttpErrorResponse) => {
          this.mostrarError(error);
        },
      });
  }

  private esEstadoValido(valor: string): valor is EstadoReceta {
    return this.estados.some(estado => estado.valor === valor);
  }

  private mostrarError(error: HttpErrorResponse): void {
    if (error.status === 401) {
      this.auth.logout();
      void this.router.navigate(['/login']);
      return;
    }

    const mensaje = error.error?.error;

    this.error.set(
      typeof mensaje === 'string'
        ? mensaje
        : 'No se pudo completar la operación. Inténtalo de nuevo.'
    );
  }
}