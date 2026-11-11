export interface NuevaReceta {
  titulo: string;
  descripcion: string;
  raciones: number;
  tiempo_preparacion_min: number;
  dificultad: string;
  categorias: number[];
  pasos: string[];
  ingredientes: { nombre: string; cantidad: number | null; unidad: string | null }[];
}