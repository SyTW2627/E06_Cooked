// Afinidad de una receta para el usuario de la sesión (SCRUM-116).
// Es una estimación personal: no se compara con otros usuarios.

// Puntuación de un método (0–100) y su peso en la media. null: el método no tiene datos
// para este usuario y no cuenta en la media.
export type MetodoAfinidad = { puntuacion: number; peso: number } | null;

export interface DesgloseAfinidad {
  contenido: MetodoAfinidad;
  popularidad: MetodoAfinidad;
  colaborativo: MetodoAfinidad;
}

export type Afinidad =
  | { estado: 'propia' }
  | { estado: 'resenada'; puntuacion: number }
  | { estado: 'excluida' }
  | {
      estado: 'calculada';
      afinidad: number;
      motivo: string;
      personalizada: boolean;
      desglose: DesgloseAfinidad;
    };
