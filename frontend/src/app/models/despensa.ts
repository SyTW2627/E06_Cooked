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
