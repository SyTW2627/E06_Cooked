import { Pagina } from './catalogo';

export interface Resena {
  id: number;
  puntuacion: number;
  comentario: string | null;
  creado_en: string;
  usuario_id: number;
  nombre_visible: string;
  avatar_url: string | null;
}

export interface PaginaResenas extends Pagina<Resena> {
  distribucion: number[];
}