import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { permissionGuard } from './core/guards/permission.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: 'souscription/:produit',
    canActivate: [authGuard, permissionGuard('SOUSCRIPTION_CREATE')],
    loadComponent: () =>
      import('./features/souscription/souscription.component').then((m) => m.SouscriptionComponent),
  },
  {
    path: 'consultation/contrats',
    canActivate: [authGuard, permissionGuard('CONSULTATION_CONTRATS')],
    loadComponent: () =>
      import('./features/consultation/recherche-contrats.component').then((m) => m.RechercheContratsComponent),
  },
];
