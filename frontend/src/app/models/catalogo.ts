export interface RecetaResumen {
  id: number;
  titulo: string;
  imagen_url: string | null;
  tiempo_preparacion_min: number;
  dificultad: 'facil' | 'media' | 'dificil';
  valoracion_media: number;
  num_resenas: number;
}

export interface Categoria {
  id: number;
  nombre: string;
}

export interface Pagina<T> {
  items: T[];
  total: number;
  pagina: number;
  limite: number;
}

export interface FiltrosCatalogo {
  q: string;
  categorias: number[];
  tiempoMax: string;
  pagina: number;
  autorId?: number;
}

export const ETIQUETA_DIFICULTAD: Record<string, string> = {
  facil: 'Fácil',
  media: 'Media',
  dificil: 'Difícil',
};