import { AfterViewInit, Component, NgZone, ElementRef, inject, signal, ViewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { GOOGLE_CLIENT_ID } from '../../config/google.config';
import { GoogleCredentialResponse, GoogleIdentityServices } from '../../models/login';

declare global {
  interface Window {
    google?: GoogleIdentityServices;
  }
}

@Component({
  imports: [RouterLink, ReactiveFormsModule],
  selector: 'app-login',
  styleUrl: './login.scss',
  templateUrl: './login.html',
})
export class Login implements AfterViewInit {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private ngZone = inject(NgZone);

  @ViewChild('googleButton')
  googleButton!: ElementRef<HTMLDivElement>;

  readonly contrasenaActualizada =
    inject(ActivatedRoute).snapshot.queryParams['motivo'] === 'contrasena-actualizada';

  mostrarPassword = signal(false);
  cargando = signal(false);
  errorLogin = signal('');

  form = this.fb.nonNullable.group({
    correo: ['', [Validators.required, Validators.email]],
    contrasena: ['', [Validators.required]],
  });

  ngAfterViewInit(): void {
    void this.inicializarGoogle();
  }

  private async inicializarGoogle(): Promise<void> {
    try {
      await this.cargarGoogleScript();

      if (!window.google) {
        throw new Error('Google Identity Services no está disponible.');
      }

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          this.ngZone.run(() => {
            this.iniciarSesionGoogle(response.credential);
          });
        },
        auto_select: false
      });

      window.google.accounts.id.renderButton(
        this.googleButton.nativeElement,
        {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width: 250,
          locale: 'es'
        }
      );

    } catch {
      this.errorLogin.set(
        'No se pudo cargar el inicio de sesión con Google.'
      );
    }
  }

  private cargarGoogleScript(): Promise<void> {
    if (window.google) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const script = document.createElement('script');

      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;

      script.onload = () => {
        if (window.google) {
          resolve();
        } else {
          reject(new Error('No se pudo inicializar Google.'));
        }
      };

      script.onerror = () => {
        reject(new Error('Error al cargar Google Identity Services.'));
      };

      document.head.appendChild(script);
    });
  }

  private iniciarSesionGoogle(credential: string): void {
    this.errorLogin.set('');

    if (!credential) {
      this.errorLogin.set('Google no ha devuelto un token válido.');
      return;
    }

    this.cargando.set(true);

    this.auth.loginGoogle(credential).subscribe({
      next: () => {
        const destino = this.route.snapshot.queryParamMap.get('returnUrl');

        const destinoValido =
          !!destino &&
          destino.startsWith('/') &&
          !destino.startsWith('//') &&
          !destino.includes('\\');

        void this.router.navigateByUrl(destinoValido ? destino : '/');
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.errorLogin.set(
          err.error?.error ?? 'No se pudo iniciar sesión con Google.'
        );
      }
    });
  }

  alternarPassword(): void {
    this.mostrarPassword.update((v) => !v);
  }

  iniciarSesion(): void {
    this.errorLogin.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    const { correo, contrasena } = this.form.getRawValue();

    this.auth.login(correo, contrasena).subscribe({
      next: () => {
        const destino = this.route.snapshot.queryParamMap.get('returnUrl');

        const destinoValido =
          !!destino &&
          destino.startsWith('/') &&
          !destino.startsWith('//') &&
          !destino.includes('\\');

        void this.router.navigateByUrl(destinoValido ? destino : '/');
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.errorLogin.set(err.error?.error ?? 'No se pudo conectar con el servidor.');
      },
    });
  }
}