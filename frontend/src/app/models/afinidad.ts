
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
