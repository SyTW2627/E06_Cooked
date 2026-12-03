export interface Recomendacion {
  recetaId: number;
  puntuacion: number;
  motivo: string;
  titulo: string;
  imagen_url: string | null;
  dificultad: string;
  tiempo_preparacion_min: number | null;
  valoracion_media: number;
  num_resenas: number;
  kcal_racion: number | null;
}

export interface FiltrosRecomendaciones {
  limite?: number;
  tiempoMax?: number;
  kcalMax?: number;
  categoria?: number;
  proteinasMin?: number;
  hidratosMax?: number;
  grasasMax?: number;
}

export interface Chip {
  id: string;
  texto: string;
  filtros?: FiltrosRecomendaciones;
  filtroLocal?: (r: Recomendacion) => boolean;
}

export interface FilaCategoria {
  categoriaId: number;
  nombre: string;
  recomendaciones: Recomendacion[];
}