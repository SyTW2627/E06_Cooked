
export type EstadoReceta =
  | 'pendiente'
  | 'en_preparacion'
  | 'finalizada';

export interface RecetaGuardada {
  id: number;
  titulo: string;
  imagen_url: string | null;
  tiempo_preparacion_min: number;
  dificultad: 'facil' | 'media' | 'dificil';
  valoracion_media: string;
  num_resenas: number;
  estado: EstadoReceta;
  guardada_en: string;
  estado_actualizado_en: string;
}

export interface RecetasGuardadasRespuesta {
  recetas: RecetaGuardada[];
}

export interface EntradaBiblioteca {
  usuario_id: number;
  receta_id: number;
  estado: EstadoReceta;
  creado_en: string;
  actualizado_en: string;
}

export interface GuardarRecetaRespuesta {
  guardada: EntradaBiblioteca;
}