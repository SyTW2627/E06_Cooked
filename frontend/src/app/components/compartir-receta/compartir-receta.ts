import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';

import { Amigo } from '../../models/social';
import { AuthService } from '../../services/auth.service';
import { SocialService } from '../../services/social.service';

@Component({
  selector: 'app-compartir-receta',
  imports: [RouterLink],
  templateUrl: './compartir-receta.html',
  styleUrl: './compartir-receta.scss',
})
export class CompartirReceta {
  private readonly social = inject(SocialService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destruccion = inject(DestroyRef);

  readonly recetaId = input.required<number>();

  readonly abierto = signal(false);
  readonly cargando = signal(false);
  readonly enviando = signal(false);
  readonly amigos = signal<Amigo[]>([]);
  readonly receptor = signal('');
  readonly error = signal('');
  readonly mensaje = signal('');

  alternar(): void {
    if (this.enviando()) return;

    if (!this.auth.sesionActiva()) {
      this.iniciarSesion();
      return;
    }

    this.abierto.update(valor => !valor);

    if (this.abierto()) {
      this.receptor.set('');
      this.mensaje.set('');
      this.amigos.set([]);
      this.cargarAmigos();
    }
  }

  cargarAmigos(): void {
    if (this.cargando()) return;

    this.error.set('');
    this.cargando.set(true);

    this.social.listarAmigos().pipe(
      takeUntilDestroyed(this.destruccion),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: respuesta => this.amigos.set(respuesta.amigos),
      error: err => this.gestionarError(
        err,
        'No se pudieron cargar tus amigos.'
      ),
    });
  }

  compartir(): void {
    if (this.enviando() || this.cargando()) return;

    if (!this.auth.sesionActiva()) {
      this.iniciarSesion();
      return;
    }

    const receptorId = Number(this.receptor());
    const recetaId = Number(this.recetaId());
    const amigo = this.amigos().find(
      valor => Number(valor.id) === receptorId
    );

    if (
      !amigo ||
      !Number.isSafeInteger(receptorId) ||
      receptorId <= 0 ||
      !Number.isSafeInteger(recetaId) ||
      recetaId <= 0
    ) {
      this.error.set('Selecciona un amigo.');
      return;
    }

    this.error.set('');
    this.enviando.set(true);

    this.social.compartirReceta(receptorId, recetaId).pipe(
      takeUntilDestroyed(this.destruccion),
      finalize(() => this.enviando.set(false)),
    ).subscribe({
      next: () => {
        this.mensaje.set(
          `Receta compartida con ${amigo.nombre_visible}.`
        );
        this.abierto.set(false);
        this.receptor.set('');
      },
      error: err => this.gestionarError(
        err,
        'No se pudo compartir la receta.'
      ),
    });
  }

  private gestionarError(
    err: HttpErrorResponse,
    alternativa: string
  ): void {
    if (err.status === 401) {
      this.iniciarSesion();
    } else {
      this.error.set(err.error?.error ?? alternativa);
    }
  }

  private iniciarSesion(): void {
    this.auth.logout();

    void this.router.navigate(['/login'], {
      queryParams: { returnUrl: this.router.url },
    });
  }
}