import { Component, DestroyRef, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-aviso-sesion',
  templateUrl: './aviso-sesion.html',
  styleUrl: './aviso-sesion.scss',
})
export class AvisoSesion {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destruccion = inject(DestroyRef);

  readonly mostrarAviso = signal(false);
  readonly caducada = signal(false);
  readonly renovando = signal(false);
  readonly error = signal('');

  constructor() {
    const actualizar = () => this.revisarSesion();
    const sincronizar = () => {
      this.auth.sincronizarSesion();
      this.revisarSesion();
    };

    this.revisarSesion();

    const intervalo = window.setInterval(actualizar, 1000);

    document.addEventListener('visibilitychange', actualizar);
    window.addEventListener('storage', sincronizar);

    this.destruccion.onDestroy(() => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', actualizar);
      window.removeEventListener('storage', sincronizar);
    });
  }

  private revisarSesion(): void {
    const segundos = this.auth.segundosRestantesSesion();

    if (segundos === null) {
      this.mostrarAviso.set(false);
      return;
    }

    if (segundos === 0) {
      this.marcarCaducada();
      return;
    }

    this.caducada.set(false);
    this.mostrarAviso.set(segundos <= 300);
  }

  private marcarCaducada(): void {
    this.auth.logout();
    this.mostrarAviso.set(false);
    this.caducada.set(true);
    this.error.set('');
  }

  continuar(): void {
    if (this.renovando()) return;

    if (!this.auth.sesionActiva()) {
      this.marcarCaducada();
      return;
    }

    this.renovando.set(true);
    this.error.set('');

    this.auth.renovarSesion().pipe(
      takeUntilDestroyed(this.destruccion),
      finalize(() => this.renovando.set(false)),
    ).subscribe({
      next: () => this.revisarSesion(),
      error: err => {
        if (err.status === 401 || !this.auth.sesionActiva()) {
          this.marcarCaducada();
        } else {
          this.error.set(
            'No se pudo renovar la sesión. Puedes volver a intentarlo.'
          );
        }
      },
    });
  }

  iniciarSesion(): void {
    const destino = this.router.url.startsWith('/login')
      ? '/'
      : this.router.url;

    this.auth.logout();
    this.caducada.set(false);
    this.mostrarAviso.set(false);

    void this.router.navigate(['/login'], {
      queryParams: { returnUrl: destino },
    });
  }
}