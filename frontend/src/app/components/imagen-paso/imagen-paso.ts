import {
  Component,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';

import { PreparacionesService } from '../../services/preparaciones.service';

@Component({
  selector: 'app-imagen-paso',
  standalone: true,
  templateUrl: './imagen-paso.html',
  styleUrl: './imagen-paso.scss',
})
export class ImagenPaso {
  private preparacionesService = inject(PreparacionesService);

  preparacionId = input.required<number>();
  pasoId = input.required<number>();
  numero = input.required<number>();
  tieneImagen = input(false);

  urlImagen = signal('');
  cargando = signal(false);
  errorImagen = signal('');
  ilustracionNoDisponible = signal(false);
  reintentos = signal(0);

  constructor() {
    effect(onCleanup => {
      const preparacionId = this.preparacionId();
      const pasoId = this.pasoId();
      const tieneImagen = this.tieneImagen();

      this.reintentos();

      this.urlImagen.set('');
      this.errorImagen.set('');
      this.ilustracionNoDisponible.set(false);
      this.cargando.set(tieneImagen);

      if (!tieneImagen) {
        return;
      }

      let urlTemporal: string | null = null;

      const suscripcion = this.preparacionesService
        .obtenerImagenPaso(preparacionId, pasoId)
        .subscribe({
          next: archivo => {
            urlTemporal = URL.createObjectURL(archivo);
            this.urlImagen.set(urlTemporal);
            this.cargando.set(false);
          },
          error: () => {
            this.cargando.set(false);
            this.errorImagen.set(
              'No se pudo cargar la imagen de este paso.'
            );
          },
        });

      onCleanup(() => {
        suscripcion.unsubscribe();

        if (urlTemporal !== null) {
          URL.revokeObjectURL(urlTemporal);
        }
      });
    });
  }

  reintentar(): void {
    this.reintentos.update(valor => valor + 1);
  }

  falloVisualizacion(): void {
    this.urlImagen.set('');
    this.errorImagen.set(
      'No se pudo mostrar la imagen de este paso.'
    );
  }
}