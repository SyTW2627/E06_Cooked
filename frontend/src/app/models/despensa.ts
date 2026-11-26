import { RecetaResumen } from './catalogo';

export interface IngredienteDespensa {
  ingredienteId: number;
  nombre: string;
  cantidad: number | null;
  unidad: string | null;
}

export interface CantidadDespensa {
  cantidad: number | null;
  unidad: string | null;
}

export interface NuevoIngredienteDespensa extends CantidadDespensa {
  ingredienteId: number;
}

// SCRUM-55: lo que falta de una receta (cantidades ya escaladas a las raciones pedidas).
export interface FaltaIngrediente {
  ingredienteId: number;
  nombre: string;
  cantidad: number;
  unidad: string;
}

export interface Disponibilidad {
  recetaId: number;
  tieneTodo: boolean;
  tiene: number[]; // ingredientes de la receta que están en mi despensa
  faltan: FaltaIngrediente[];
  cobertura: number;
}

// Una receta de "¿Qué puedes cocinar?": los campos del listado de recetas más su disponibilidad.
export interface RecetaDespensa extends RecetaResumen {
  kcal_racion: number | null;
  tieneTodo: boolean;
  tiene: number[];
  faltan: FaltaIngrediente[];
  cobertura: number;
}
