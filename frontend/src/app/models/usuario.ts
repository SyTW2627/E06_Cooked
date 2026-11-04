
import { Usuario } from './auth';
// Perfil del usuario
export interface UsuarioPerfil extends Usuario {
  avatar_url: string | null;
  creado_en: string;
  actualizado_en: string;
}
// Respuesta de la API al obtener el perfil del usuario
export interface PerfilRespuesta {
  usuario: UsuarioPerfil;
}
// Gestion de perfil
export interface CambiosPerfil {
  nombre_visible?: string;
  nombre_usuario?: string;
  avatar_url?: string | null;
}
// Gestion de contraseña
export interface CambioContrasena {
  contrasena_actual: string;
  contrasena_nueva: string;
}

export interface CambioContrasenaRespuesta {
  message: string;
}