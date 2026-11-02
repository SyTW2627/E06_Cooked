import { Routes } from '@angular/router';
import { Catalogo } from './pages/catalogo/catalogo';
import { RecetaDetalle } from './pages/receta-detalle/receta-detalle';
import { Home } from './pages/home/home';

export const routes: Routes = [
  { path: '', component: Home, title: 'Inicio | Cooked' },
  { path: 'recetas', component: Catalogo, title: 'Recetas | Cooked' },
  { path: 'recetas/:id', component: RecetaDetalle, title: 'Receta | Cooked' },
];