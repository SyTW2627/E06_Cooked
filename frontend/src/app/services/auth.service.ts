import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { LoginRespuesta, Usuario } from '../models/auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private readonly apiUrl = '/api/auth';
  private readonly tokenActual = signal(localStorage.getItem('token'));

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
          localStorage.setItem('usuario', JSON.stringify(res.usuario));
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

  private guardarSesion(res: LoginRespuesta): void {
    localStorage.setItem('token', res.token);
    localStorage.setItem('token_expira', String(Date.now() + res.expires_in * 1000));
    localStorage.setItem('usuario', JSON.stringify(res.usuario));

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
  }

  usuarioActual(): Usuario | null {
    const datos = localStorage.getItem('usuario');
    
    if (!datos) return null;

    try {
      return JSON.parse(datos) as Usuario;
    } catch {
      return null;
    }
  }
}
