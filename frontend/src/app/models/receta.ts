export interface IngredienteReceta {
  id: number;
  nombre: string;
  cantidad: number | null;
  unidad: string | null;
}

export interface PasoReceta {
  id: number;
  numero: number;
  instruccion: string;
  temporizador_segundos: number | null;
  imagen_url: string | null;
}

export interface Valores {
  kcal: number | null;
  proteinas_g: number | null;
  hidratos_g: number | null;
  azucares_g: number | null;
  grasas_g: number | null;
}

export interface Nutricion {
  por_racion: Valores;
  total: Valores;
  sin_calcular: string[];
}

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

  autor: {
    id: number | null;
    nombre_visible: string | null;
    avatar_url: string | null;
  };

  ingredientes: IngredienteReceta[];
  pasos: PasoReceta[];
  categorias: { id: number; nombre: string }[];
  nutricion: Nutricion;
}