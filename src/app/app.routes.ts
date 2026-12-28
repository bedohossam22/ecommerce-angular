import { Routes } from '@angular/router';
import { Storefront } from './storefront';

export const routes: Routes = [
  { path: '', component: Storefront, pathMatch: 'full' },
  {
    path: 'admin/customers',
    loadComponent: () =>
      import('./admin/customers/admin-customers').then((module) => module.AdminCustomers),
  },
  {
    path: 'admin/orders',
    loadComponent: () =>
      import('./admin/orders/admin-orders').then((module) => module.AdminOrders),
  },
  {
    path: 'admin/revenue',
    loadComponent: () =>
      import('./admin/revenue/admin-revenue').then((module) => module.AdminRevenue),
  },
  { path: '**', redirectTo: '' },
];
