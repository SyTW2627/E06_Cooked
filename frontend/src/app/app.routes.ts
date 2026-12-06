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
import { authGuard } from './guards/auth.guard';
import { RecuperarPassword } from './pages/recuperar-password/recuperar-password';
import { RestablecerPassword } from './pages/restablecer-password/restablecer-password';
import { Preferencias } from './pages/preferencias/preferencias';
import { Reverse } from './pages/reverse/reverse';

export const routes: Routes = [
  { path: '', component: Home, title: 'Inicio | Cooked' },
  { path: 'login', component: Login, title: 'Login | Cooked' },
  { path: 'home', component: Home, title: 'Inicio | Cooked' },
  { path: 'recetas', component: Catalogo, title: 'Recetas | Cooked' },
  { path: 'recetas/nueva', component: CrearReceta, canActivate: [authGuard], title: 'Nueva Receta | Cooked'},
  { path: 'recetas/:id/editar',component: CrearReceta, canActivate: [authGuard],title: 'Editar receta | Cooked',},
  { path: 'recetas/:id', component: RecetaDetalle, title: 'Receta | Cooked' },
  { path: 'perfil', component: Perfil, canActivate: [authGuard], title: 'Mi perfil | Cooked' },
  { path: 'registro', component: Registro, title: 'Registro | Cooked' },
  { path: 'despensa', component: Despensa, canActivate: [authGuard],title: 'Despensa | Cooked' },
  { path: 'planificador', component: Planificador, canActivate: [authGuard], title: 'Planificador | Cooked' },
  { path: 'recomiendame', component: Recomiendame, canActivate: [authGuard], title: 'Te recomendamos | Cooked' },
  {path: 'reverse', component: Reverse,canActivate: [authGuard],title: 'Cooked Reverse | Cooked'},
  { path: 'cocina-guiada', component: CocinaGuiada, canActivate: [authGuard], title: 'Cocina guiada | Cooked' },
  { path: 'recuperar-password', component: RecuperarPassword, title: 'Recuperar contraseña | Cooked' },
  { path: 'restablecer-password', component: RestablecerPassword, title: 'Restablecer contraseña | Cooked' },
  { path: 'registro/preferencias', component: Preferencias, data: { modo: 'registro'}, canActivate: [authGuard], title: 'Preferencias | Cooked' },
  { path: 'preferencias', component: Preferencias, data: { modo: 'perfil'}, canActivate: [authGuard], title: 'Preferencias | Cooked' },
];