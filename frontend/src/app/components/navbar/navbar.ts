import { Component, ElementRef, inject, signal, computed } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { CampanaNotificaciones } from '../campana-notificaciones/campana-notificaciones';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, CampanaNotificaciones],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
  host: {
    '(document:click)': 'cerrarAlPulsarFuera($event)',
    '(document:keydown.escape)': 'cerrarConEscape()',
  },
})
export class Navbar {
  readonly auth = inject(AuthService);
  readonly avatarPorDefecto = '/images/avatar-default.svg';
  private router = inject(Router);
  private elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fotoFallida = signal<string | null>(null);

  menuAbierto = signal(false);
  menuLinksAbierto = signal(false);

  readonly avatarUrl = computed(() => {
  if (!this.auth.sesionActiva()) return this.avatarPorDefecto;

  const foto = this.auth.usuarioActual()?.avatar_url;

  return foto && foto !== this.fotoFallida() ? foto : this.avatarPorDefecto;
});

avatarConError(): void {
  this.fotoFallida.set(this.auth.usuarioActual()?.avatar_url ?? null);
}

  alternarMenu(): void {
    this.menuAbierto.update(abierto => !abierto);
  }

  cerrarMenu(): void {
    this.menuAbierto.set(false);
  }

  cerrarSesion(): void {
    this.auth.logout();
    this.cerrarMenu();
    void this.router.navigate(['/login']);
  }

  cerrarAlPulsarFuera(evento: Event): void {
    if (!this.menuAbierto()) {
      return;
    }

    const zonaUsuario =
      this.elemento.nativeElement.querySelector('.navbar__user');

    if (
      evento.target instanceof Node &&
      !zonaUsuario?.contains(evento.target)
    ) {
      this.cerrarMenu();
    }
  }

  cerrarConEscape(): void {
    if (!this.menuAbierto()) {
      return;
    }

    this.cerrarMenu();

    const boton =
      this.elemento.nativeElement.querySelector<HTMLButtonElement>(
        '.navbar__profile'
      );

    boton?.focus();
  }

  alternarMenuLinks(): void {
    this.menuLinksAbierto.update(v => !v);
  }

  cerrarMenuLinks(): void {
    this.menuLinksAbierto.set(false);
  }
}