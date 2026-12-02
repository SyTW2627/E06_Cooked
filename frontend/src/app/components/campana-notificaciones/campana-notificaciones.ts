import { Component, ElementRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NotificacionesService } from '../../services/notificaciones.service';
import { AuthService } from '../../services/auth.service';
import { Notificacion } from '../../models/notificacion';


@Component({
  selector: 'app-campana-notificaciones',
  imports: [RouterLink, DatePipe],
  templateUrl: './campana-notificaciones.html',
  styleUrl: './campana-notificaciones.scss',
  host: {
    '(document:click)': 'cerrarAlPulsarFuera($event)',
    '(document:keydown.escape)': 'cerrar()',
  },
})
export class CampanaNotificaciones implements OnInit {
  private readonly servicio = inject(NotificacionesService);
  readonly auth = inject(AuthService);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly noLeidas = signal(0);
  readonly notificaciones = signal<Notificacion[]>([]);
  readonly abierta = signal(false);
  readonly cargando = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    if (!this.auth.sesionActiva()) {
      return;
    }

    this.servicio.contarNoLeidas().subscribe({
      next: respuesta => this.noLeidas.set(respuesta.total),
      error: () => this.noLeidas.set(0),
    });
  }

  alternar(): void {
    if (this.abierta()) {
      this.cerrar();
      return;
    }

    this.abierta.set(true);
    this.cargando.set(true);
    this.error.set('');

    this.servicio.listar().subscribe({
      next: respuesta => {
        this.notificaciones.set(respuesta.notificaciones);
        this.cargando.set(false);
        this.marcarLeidas();
      },
      error: () => {
        this.cargando.set(false);
        this.error.set('No se pudieron cargar las notificaciones.');
      },
    });
  }


  private marcarLeidas(): void {
    if (this.notificaciones().every(n => n.leida)) {
      return;
    }

    this.servicio.marcarLeidas().subscribe({
      next: () => this.noLeidas.set(0),
    });
  }

  cerrar(): void {
    this.abierta.set(false);
  }

  cerrarAlPulsarFuera(evento: Event): void {
    if (
      this.abierta() &&
      evento.target instanceof Node &&
      !this.elemento.nativeElement.contains(evento.target)
    ) {
      this.cerrar();
    }
  }

  texto(n: Notificacion): string {
    switch (n.tipo) {
      case 'resena':
        return `${n.nombre_visible} ha reseñado «${n.receta_titulo}»`;
      case 'solicitud':
        return `${n.nombre_visible} te ha enviado una solicitud de amistad`;
      case 'receta_compartida':
        return `${n.nombre_visible} te ha compartido «${n.receta_titulo}»`;
    }
  }

  enlace(n: Notificacion): string {
    return n.tipo === 'solicitud' ? '/perfil' : `/recetas/${n.receta_id}`;
  }
}
