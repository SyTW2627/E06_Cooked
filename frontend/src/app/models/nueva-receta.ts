export interface PasoNuevaReceta {
  id?: number;
  instruccion: string;
  temporizador_segundos?: number | null;
}

export interface NuevaReceta {
  titulo: string;
  descripcion: string;
  raciones: number;
  tiempo_preparacion_min: number;
  dificultad: string;
  categorias: number[];

  // Mantiene la compatibilidad con el formulario actual.
  pasos: (string | PasoNuevaReceta)[];

  ingredientes: {
    nombre: string;
    cantidad: number | null;
    unidad: string | null;
  }[];
}