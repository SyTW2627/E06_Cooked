export type Franja = 'comida' | 'cena';

// Datos de la receta que muestra cada tarjeta del planificador
export interface RecetaPlato {
  id: number;
  titulo: string;
  imagen_url: string | null;
  tiempo_preparacion_min: number;
}

// Un hueco de la semana (día 1 = lunes ... 7 = domingo) con su receta
export interface PlatoMenu {
  dia: number;
  franja: Franja;
  receta: RecetaPlato;
}

// Lo que devuelve el GET y el PUT
export interface Menu {
  fecha_inicio: string; // 'AAAA-MM-DD', siempre un lunes
  num_personas: number;
  platos: PlatoMenu[];
}

// Lo que se envía al guardar: aquí solo hace falta el id de la receta
export interface PlatoGuardar {
  dia: number;
  franja: Franja;
  receta_id: number;
}

export interface MenuGuardar {
  num_personas: number;
  platos: PlatoGuardar[];
}

// Receta propuesta por el planificador
export interface Propuesta extends RecetaPlato {
  aprovecha_despensa: boolean;
}

// Una línea de la lista de la compra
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

// Respuesta al completar un plato o toda la semana
export interface ResultadoCompletar {
  menu: Menu;
  despensa: { actualizados: number; agotados: number };
}