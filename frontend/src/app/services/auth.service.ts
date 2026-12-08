import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, throwError } from 'rxjs';
import { LoginRespuesta, Usuario } from '../models/auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private readonly apiUrl = '/api/auth';
  private readonly tokenActual = signal(localStorage.getItem('token'));
  private readonly usuarioSignal = signal<Usuario | null>(this.leerUsuarioAlmacenado());
  constructor() {
    if (!this.sesionActiva()) {
      this.logout();
    }
  }

  segundosRestantesSesion(): number | null {
    if (!this.tokenActual()) return null;

    const expiracion = Number(localStorage.getItem('token_expira'));

    return Number.isFinite(expiracion)
      ? Math.max(0, Math.ceil((expiracion - Date.now()) / 1000))
      : 0;
  }

  sincronizarSesion(): void {
    this.tokenActual.set(localStorage.getItem('token'));
    this.usuarioSignal.set(this.leerUsuarioAlmacenado());
  }


  sesionActiva(): boolean {
    const token = this.tokenActual();
    const expiracion = Number(localStorage.getItem('token_expira'));

    return !!token && Number.isFinite(expiracion) && expiracion > Date.now();
  }

  login(correo: string, contrasena: string): Observable<LoginRespuesta> {
    return this.http
      .post<LoginRespuesta>(`${this.apiUrl}/login`, { correo, contrasena })
      .pipe(
        tap((res) => {
          localStorage.setItem('token', res.token);
          localStorage.setItem('token_expira', String(Date.now() + res.expires_in * 1000));
          this.actualizarUsuario(res.usuario);
          this.tokenActual.set(res.token);
        })
      );
  }

  solicitarRecuperacion(correo: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.apiUrl}/recuperar-password`,
      { correo }
    );
  }

  restablecerPassword(token: string, contrasena_nueva: string): Observable<{ message: string }> {
  return this.http.post<{ message: string }>(
    `${this.apiUrl}/restablecer-password`,
    { token, contrasena_nueva }
  );
}

  loginGoogle(credential:string): Observable<LoginRespuesta> {
    return this.http
      .post<LoginRespuesta>(`${this.apiUrl}/google`, { credential })
      .pipe(
        tap((res) => this.guardarSesion(res))
      );
  }

  // Renueva la sesión del usuario si el token actual es válido y no ha caducado.
  renovarSesion(): Observable<LoginRespuesta> {
    const token = this.tokenActual();

    if (!token || !this.sesionActiva()) {
      return throwError(() => new Error(
        'Tu sesión ha caducado. Inicia sesión de nuevo.'
      ));
    }

    return this.http.post<LoginRespuesta>(
      `${this.apiUrl}/renovar`,
      {},
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    ).pipe(
      tap(res => {
        // Evita restaurar una sesión cerrada mientras esperaba la respuesta.
        if (
          this.tokenActual() !== token ||
          localStorage.getItem('token') !== token ||
          !this.sesionActiva()
        ) {
          throw new Error('La sesión ha cambiado o ha caducado.');
        }

        this.guardarSesion(res);
      })
    );
  }

  private guardarSesion(res: LoginRespuesta): void {
    const expiracion = res.expires_at
      ? Date.parse(res.expires_at)
      : Date.now() + res.expires_in * 1000;

    if (!Number.isFinite(expiracion) || expiracion <= Date.now()) {
      throw new Error('La sesión recibida no es válida.');
    }

    localStorage.setItem('token', res.token);
    localStorage.setItem('token_expira', String(expiracion));
    this.actualizarUsuario(res.usuario);

    this.tokenActual.set(res.token);
  }

  register(datos: {
    correo: string;
    nombre_usuario: string;
    nombre_visible: string;
    contrasena: string;
  }): Observable<{ message: string; usuario: Usuario }> {
    return this.http.post<{ message: string; usuario: Usuario }>(
      `${this.apiUrl}/register`,
      datos
    );
  }

  logout(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('token_expira');
    localStorage.removeItem('usuario');

    this.tokenActual.set(null);
    this.usuarioSignal.set(null);
  }


  usuarioActual(): Usuario | null {
    return this.usuarioSignal();
  }

  actualizarUsuario(usuario: Usuario): void {
    localStorage.setItem('usuario', JSON.stringify(usuario));
    this.usuarioSignal.set(usuario);
  }

  private leerUsuarioAlmacenado(): Usuario | null {
    const datos = localStorage.getItem('usuario');

    if (!datos) return null;

    try {
      return JSON.parse(datos) as Usuario;
    } catch {
      return null;
    }
  }
}
