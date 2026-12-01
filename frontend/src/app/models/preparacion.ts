export interface IngredientePreparacion {
  id: number;
  nombre: string;
  cantidad_original: number | null;
  cantidad: number | null;
  unidad: string | null;
}

export interface PasoPreparacion {
  id: number;
  numero: number;
  instruccion: string;
  temporizador_segundos: number | null;
  completado_en: string | null;
  tiene_imagen: boolean;
}

export interface Preparacion {
  id: number;
  usuario_id: number;
  receta_id: number | null;
  titulo: string;

  raciones_originales: number;
  raciones: number;

  estado: 'en_curso' | 'pausada' | 'finalizada' | 'abandonada';
  paso_actual: number;

  creado_en: string;
  actualizado_en: string;
  finalizado_en: string | null;
  abandonado_en: string | null;

  ingredientes: IngredientePreparacion[];
  pasos: PasoPreparacion[];
}

export interface RespuestaPreparacion {
  preparacion: Preparacion;
  message?: string;
}

export interface ResumenPreparacion {
  id: number;
  receta_id: number | null;
  titulo: string;
  imagen_url: string | null;
  raciones: number;
  estado: 'en_curso' | 'pausada';
  paso_actual: number;
  actualizado_en: string;
  total_pasos: number;
  pasos_completados: number;
}

export interface ResumenHistorialPreparacion {
  id: number;
  receta_id: number | null;
  titulo: string;
  raciones: number;
  estado: 'finalizada' | 'abandonada';
  paso_actual: number;
  actualizado_en: string;
  finalizado_en: string | null;
  abandonado_en: string | null;
  total_pasos: number;
  pasos_completados: number;
}

export interface RespuestaHistorialPreparaciones {
  preparaciones: ResumenHistorialPreparacion[];
  total: number;
  pagina: number;
  limite: number;
}