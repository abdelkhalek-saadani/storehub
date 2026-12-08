import { Routes } from '@angular/router';
import { authGuard } from '@core';
import { AdminLayout } from '@theme/admin-layout/admin-layout';
import { Dashboard } from './routes/dashboard/dashboard';
import { Error403 } from './routes/sessions/error-403';
import { Error404 } from './routes/sessions/error-404';
import { Error500 } from './routes/sessions/error-500';

export const routes: Routes = [
  { path: 'dev', loadComponent: () => import('./dev/dev') },
  {
    path: '',
    component: AdminLayout,
    data: { roles: ['STORE_OWNER'] },
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: Dashboard },
      {
        path: 'products',
        loadChildren: () => import('./routes/products/products.routes').then((m) => m.routes),
      },
      {
        path: 'inventory',
        loadComponent: () =>
          import('./routes/inventory/inventory-list').then((m) => m.InventoryList),
        data: { title: 'Inventory' },
      },
      {
        path: 'stock',
        loadComponent: () => import('./routes/stock/stock-list').then((m) => m.StockList),
        data: { title: 'Stock' },
      },

      {
        path: 'discounts',
        loadComponent: () => import('./routes/discounts/list').then((m) => m.DiscountsList),
        data: { title: 'Discounts' },
      },
      {
        path: 'slots',
        loadComponent: () => import('./routes/slots/slots-page').then((m) => m.SlotsPage),
        data: { title: 'Delivery slots' },
      },
      {
        path: 'stock-reservations',
        loadComponent: () =>
          import('./routes/stock-reservations/list').then((m) => m.StockReservationsList),
        data: { title: 'Stock reservations' },
      },
      {
        path: 'orders',
        loadComponent: () => import('./routes/orders/list').then((m) => m.OrdersList),
        data: { title: 'Orders' },
      },
      {
        path: 'payments',
        loadComponent: () => import('./routes/payments/payments-list').then((m) => m.PaymentsList),
        data: { title: 'Payments' },
      },
      {
        path: 'profile/settings',
        loadComponent: () => import('./routes/my-profile/profile-page').then((m) => m.ProfilePage),
        data: { title: 'My profile' },
      },
      {
        path: 'store',
        loadComponent: () => import('./routes/store/edit-page').then((m) => m.StoreEditPage),
      },
    ],
  },
  {
    path: '',
    component: AdminLayout,
    children: [
      { path: '403', component: Error403 },
      { path: '404', component: Error404 },
      { path: '500', component: Error500 },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
