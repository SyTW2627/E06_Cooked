export interface ObjetivosNutricionales {
  kcal_racion?: number;
  proteinas_racion?: number;
  hidratos_racion?: number;
  grasas_racion?: number;
  azucares_racion?: number;
}

export interface FiltrosReverse {
  tiempoMax?: number;
  kcalMax?: number;
  categoria?: number;
  proteinasMin?: number;
  hidratosMax?: number;
  grasasMax?: number;
}

export interface SolicitudReverse {
  objetivos: ObjetivosNutricionales;
  filtros?: FiltrosReverse;
  limite?: number;
}

export interface RecomendacionReverse {
  recetaId: number;
  puntuacion: number;
  afinidad: number;
  similitudNutricional: number;
  compatibilidad: number;
  motivo: string;
  titulo: string;
  imagen_url: string | null;
  dificultad: string;
  tiempo_preparacion_min: number | null;
  valoracion_media: number;
  num_resenas: number;
  kcal_racion: number | null;
  proteinas_racion: number | null;
  hidratos_racion: number | null;
  grasas_racion: number | null;
  azucares_racion: number | null;
}

export interface RespuestaReverse {
  recomendaciones: RecomendacionReverse[];
}