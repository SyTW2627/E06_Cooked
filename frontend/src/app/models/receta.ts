export interface Receta {
  id: number;
  titulo: string;
  descripcion: string | null;
  imagen_url: string | null;
  raciones: number;
  tiempo_preparacion_min: number;
  dificultad: 'facil' | 'media' | 'dificil';
  valoracion_media: number;
  num_resenas: number;
  creado_en: string;
  autor: { id: number | null; nombre_visible: string | null; avatar_url: string | null };
  ingredientes: { id: number; nombre: string; cantidad: number | null; unidad: string | null }[];
  pasos: { numero: number; instruccion: string }[];
  categorias: { id: number; nombre: string }[];
}