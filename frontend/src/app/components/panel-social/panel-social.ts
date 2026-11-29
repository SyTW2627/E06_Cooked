import {
  Component, DestroyRef, OnInit, inject, signal
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, finalize, forkJoin } from 'rxjs';
import {
  Amigo, RecetaCompartida, Solicitud, UsuarioBusqueda
} from '../../models/social';
import { SocialService } from '../../services/social.service';
import { AuthService } from '../../services/auth.service';

import {output} from '@angular/core';

type VistaSocial = 'amigos' | 'buscar' | 'solicitudes' | 'recetas';

@Component({
  selector: 'app-panel-social',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './panel-social.html',
  styleUrl: './panel-social.scss',
})
export class PanelSocial implements OnInit {
  private readonly social = inject(SocialService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destruccion = inject(DestroyRef);

  readonly vista = signal<VistaSocial>('amigos');
  readonly amigos = signal<Amigo[]>([]);
  readonly recibidas = signal<Solicitud[]>([]);
  readonly enviadas = signal<Solicitud[]>([]);
  readonly recetas = signal<RecetaCompartida[]>([]);
  readonly paginaRecetas = signal(1);
  readonly totalRecetas = signal(0);
  readonly totalPaginasRecetas = signal(1);

  readonly cargando = signal(false);
  readonly procesando = signal(false);
  readonly error = signal('');
  readonly mensaje = signal('');

  readonly textoBusqueda = new FormControl('', { nonNullable: true });
  readonly resultados = signal<UsuarioBusqueda[]>([]);
  readonly buscando = signal(false);
  readonly busquedaRealizada = signal(false);
  readonly errorBusqueda = signal('');
  readonly amistadesActualizadas = output<void>();

  ngOnInit(): void {
    this.actualizar();
  }

  cambiarVista(vista: VistaSocial): void {
    this.vista.set(vista);
  }

  actualizar(pagina = this.paginaRecetas()): void {
    if (this.cargando() || this.procesando() || this.buscando()) {
      return;
    }

    this.cargando.set(true);
    this.error.set('');

    forkJoin({
      amigos: this.social.listarAmigos(),
      solicitudes: this.social.listarSolicitudes(),
      recetas: this.social.listarRecetasRecibidas(pagina),
    })
      .pipe(
        takeUntilDestroyed(this.destruccion),
        finalize(() => this.cargando.set(false))
      )
      .subscribe({
        next: datos => {
          this.amigos.set(datos.amigos.amigos);
          this.recibidas.set(datos.solicitudes.recibidas);
          this.enviadas.set(datos.solicitudes.enviadas);
          this.recetas.set(datos.recetas.recibidas);
          this.paginaRecetas.set(datos.recetas.pagina);
          this.totalRecetas.set(datos.recetas.total);
          this.totalPaginasRecetas.set(datos.recetas.total_paginas);
          this.amistadesActualizadas.emit();
        },
        error: (error: HttpErrorResponse) => {
          this.mostrarError(error);
        },
      });
  }

  buscarUsuarios(): void {
    if (this.buscando() || this.procesando() || this.cargando()) {
      return;
    }

    const texto = this.textoBusqueda.value.trim();

    this.errorBusqueda.set('');
    this.resultados.set([]);
    this.busquedaRealizada.set(false);

    if (texto.length < 2 || texto.length > 100) {
      this.errorBusqueda.set('Introduce entre 2 y 100 caracteres.');
      return;
    }

    this.buscando.set(true);

    this.social.buscarUsuarios(texto)
      .pipe(
        takeUntilDestroyed(this.destruccion),
        finalize(() => this.buscando.set(false))
      )
      .subscribe({
        next: respuesta => {
          this.resultados.set(respuesta.usuarios);
          this.busquedaRealizada.set(true);
        },
        error: (error: HttpErrorResponse) => {
          if (error.status === 401) {
            this.mostrarError(error);
            return;
          }

          this.errorBusqueda.set('No se pudo completar la búsqueda.');
        },
      });
  }

  enviarSolicitud(usuario: UsuarioBusqueda): void {
    if (usuario.relacion !== 'ninguna') {
      return;
    }

    this.ejecutarAccion(
      this.social.enviarSolicitud(usuario.id),
      `Solicitud enviada a ${usuario.nombre_visible}.`
    );
  }

  aceptarSolicitud(solicitud: Solicitud): void {
    this.ejecutarAccion(
      this.social.aceptarSolicitud(solicitud.id),
      `Ahora eres amigo de ${solicitud.nombre_visible}.`
    );
  }

  eliminarSolicitud(solicitud: Solicitud): void {
    this.ejecutarAccion(
      this.social.eliminarSolicitud(solicitud.id),
      solicitud.direccion === 'recibida'
        ? 'Solicitud rechazada.'
        : 'Solicitud cancelada.'
    );
  }

  eliminarAmigo(amigo: Amigo): void {
    if (
      this.cargando() ||
      this.procesando() ||
      this.buscando()
    ) {
      return;
    }

    if (!window.confirm(`¿Eliminar a ${amigo.nombre_visible} de tus amigos?`)) {
      return;
    }

    this.ejecutarAccion(
      this.social.eliminarAmistad(amigo.amistad_id),
      'Amistad eliminada.'
    );
  }

  cambiarPaginaRecetas(pagina: number): void {
    if (
      !Number.isSafeInteger(pagina) ||
      pagina < 1 ||
      pagina > this.totalPaginasRecetas()
    ) {
      return;
    }

    this.actualizar(pagina);
  }

  quitarRecetaRecibida(receta: RecetaCompartida): void {
    this.ejecutarAccion(
      this.social.eliminarRecetaRecibida(receta.id),
      'Receta retirada de recibidas.'
    );
  }

  private ejecutarAccion(
    peticion: Observable<unknown>,
    mensaje: string
  ): void {
    if (this.procesando() || this.cargando() || this.buscando()) {
      return;
    }

    this.procesando.set(true);
    this.error.set('');
    this.mensaje.set('');

    peticion
      .pipe(
        takeUntilDestroyed(this.destruccion),
        finalize(() => this.procesando.set(false))
      )
      .subscribe({
        next: () => {
          this.procesando.set(false);
          this.mensaje.set(mensaje);

          // Evita conservar relaciones antiguas en la búsqueda.
          this.resultados.set([]);
          this.busquedaRealizada.set(false);
          this.actualizar();
        },
        error: (error: HttpErrorResponse) => {
          this.mostrarError(error);
        },
      });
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
        : 'No se pudo completar la operación. Pulsa Actualizar para reintentar.'
    );
  }

  usarAvatarPredeterminado(evento: Event): void {
    const imagen = evento.target as HTMLImageElement;
    const alternativa = '/images/avatar-default.svg';

    if (imagen.getAttribute('src') !== alternativa) {
      imagen.src = alternativa;
    }
  }
}