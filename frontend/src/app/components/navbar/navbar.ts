import { Component, ElementRef, inject, signal } from '@angular/core';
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
  private router = inject(Router);
  private elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  menuAbierto = signal(false);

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
}