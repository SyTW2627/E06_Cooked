export interface UsuarioSocial {
  id: number;
  nombre_usuario: string;
  nombre_visible: string;
  avatar_url: string | null;
}

export interface UsuarioBusqueda extends UsuarioSocial {
  amistad_id: number | null;
  relacion: 'ninguna' | 'amigo' | 'enviada' | 'recibida';
}

export interface Amigo extends UsuarioSocial {
  amistad_id: number;
  aceptado_en: string;
}

export interface Solicitud {
  id: number;
  usuario_id: number;
  nombre_usuario: string;
  nombre_visible: string;
  avatar_url: string | null;
  creado_en: string;
  direccion: 'recibida' | 'enviada';
}

export interface SolicitudesRespuesta {
  recibidas: Solicitud[];
  enviadas: Solicitud[];
}

export interface RecetaCompartida {
  id: number;
  receta_id: number;
  emisor_id: number;
  creado_en: string;
  titulo: string;
  imagen_url: string | null;
  emisor_nombre_usuario: string;
  emisor_nombre_visible: string;
  emisor_avatar_url: string | null;
}

export interface RecetasRecibidasRespuesta {
  recibidas: RecetaCompartida[];
  total: number;
  pagina: number;
  total_paginas: number;
}