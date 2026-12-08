export interface Usuario {
  id: number;
  correo: string;
  nombre_usuario: string;
  nombre_visible: string;
  avatar_url?: string | null;
}

export interface LoginRespuesta {
  message: string;
  token: string;
  token_type: string;
  expires_in: number;
  expires_at?: string;
  usuario: Usuario;
}