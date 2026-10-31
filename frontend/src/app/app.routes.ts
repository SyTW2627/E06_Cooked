import { Routes } from '@angular/router';
import { RecetaDetalle } from './pages/receta-detalle/receta-detalle';

export const routes: Routes = [
    { path: 'recetas/:id', component: RecetaDetalle },
];
