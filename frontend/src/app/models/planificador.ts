export type Franja = 'comida' | 'cena';

export interface RecetaPlato {
  id: number;
  titulo: string;
  imagen_url: string | null;
  tiempo_preparacion_min: number;
}

export interface PlatoMenu {
  dia: number;
  franja: Franja;
  receta: RecetaPlato;
}

export interface Menu {
  fecha_inicio: string; 
  num_personas: number;
  platos: PlatoMenu[];
}

export interface PlatoGuardar {
  dia: number;
  franja: Franja;
  receta_id: number;
  completado: boolean;
}

export interface MenuGuardar {
  num_personas: number;
  platos: PlatoGuardar[];
}

export interface Propuesta extends RecetaPlato {
  aprovecha_despensa: boolean;
}

export interface ItemLista {
  id: number;
  ingrediente_id: number;
  nombre: string;
  cantidad: number | null;
  unidad: string | null;
  comprado: boolean;
}

export interface ListaCompra {
  fecha_inicio: string;
  items: ItemLista[];
}

export interface PlatoMenu {
  dia: number;
  franja: Franja;
  completado: boolean;
  receta: RecetaPlato;
}

export interface ResultadoCompletar {
  menu: Menu;
  despensa: { actualizados: number; agotados: number };
}