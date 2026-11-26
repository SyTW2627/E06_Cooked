export interface Temporizador {
  paso_id: number;
  duracion_segundos: number;
  restantes_segundos: number;
  estado: 'listo' | 'en_marcha' | 'pausado' | 'finalizado';
  termina_en: string | null;
  actualizado_en: string;
}

export interface RespuestaTemporizador {
  temporizador: Temporizador | null;
  servidor_ahora: string;
}