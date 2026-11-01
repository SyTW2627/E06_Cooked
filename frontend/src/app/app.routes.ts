import { Routes } from '@angular/router';
import { Catalogo } from './pages/catalogo/catalogo';
import { RecetaDetalle } from './pages/receta-detalle/receta-detalle';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'recetas' }, // temporal, hasta que exista la página de Inicio
  { path: 'recetas', component: Catalogo, title: 'Recetas | Cooked' },
  { path: 'recetas/:id', component: RecetaDetalle, title: 'Receta | Cooked' },
];