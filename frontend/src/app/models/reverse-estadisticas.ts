export type PeriodoEstadisticas = '7' | 'all';

export interface NutrientesEstadisticas {
  kcal_racion: number | null;
  proteinas_racion: number | null;
  hidratos_racion: number | null;
  grasas_racion: number | null;
  azucares_racion: number | null;
}

export type ClaveNutriente = keyof NutrientesEstadisticas;

export interface EvolucionNutricional extends NutrientesEstadisticas {
  fecha: string;
  preparaciones: number;
}

export interface EstadisticasReverse {
  periodo: PeriodoEstadisticas;
  preparaciones_totales: number;
  preparaciones_analizadas: number;
  medias: NutrientesEstadisticas;
  evolucion: EvolucionNutricional[];
}

export interface RespuestaEstadisticasReverse {
  estadisticas: EstadisticasReverse;
}