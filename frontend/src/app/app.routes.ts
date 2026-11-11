import { Routes } from '@angular/router';
import { Catalogo } from './pages/catalogo/catalogo';
import { RecetaDetalle } from './pages/receta-detalle/receta-detalle';
import { Home } from './pages/home/home';
import { Login } from './pages/login/login';
import { Perfil } from './pages/perfil/perfil';
import { Registro } from './pages/registro/registro';
import { Despensa } from './pages/despensa/despensa';
import { Planificador } from './pages/planificador/planificador';
import { Recomiendame } from './pages/recomiendame/recomiendame';
import { CocinaGuiada } from './pages/cocina-guiada/cocina-guiada';
import { CrearReceta } from './pages/crear-receta/crear-receta';

export const routes: Routes = [
  { path: '', component: Home, title: 'Inicio | Cooked' },
  { path: 'login', component: Login, title: 'Login | Cooked' },
  { path: 'home', component: Home, title: 'Inicio | Cooked' },
  { path: 'recetas', component: Catalogo, title: 'Recetas | Cooked' },
  { path: 'recetas/nueva', component: CrearReceta, title: 'Nueva Receta | Cooked'},
  { path: 'recetas/:id', component: RecetaDetalle, title: 'Receta | Cooked' },
  { path: 'perfil', component: Perfil, title: 'Mi perfil | Cooked' },
  { path: 'registro', component: Registro, title: 'Registro | Cooked' },
  { path: 'despensa', component: Despensa, title: 'Despensa | Cooked' },
  { path: 'planificador', component: Planificador, title: 'Planificador | Cooked' },
  { path: 'recomiendame', component: Recomiendame, title: 'Te recomendamos | Cooked' },
  { path: 'cocina-guiada', component: CocinaGuiada, title: 'Cocina guiada | Cooked' },
];