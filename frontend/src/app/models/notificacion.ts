export type TipoNotificacion = 'resena' | 'solicitud' | 'receta_compartida';

export interface Notificacion {
  tipo: TipoNotificacion;
  id: number;
  fecha: string;
  receta_id: number | null;
  receta_titulo: string | null;
  usuario_id: number;
  nombre_visible: string;
  avatar_url: string | null;
  leida: boolean;
}
