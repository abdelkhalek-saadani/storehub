import { Routes } from '@angular/router';
import { ProductsList } from './list/list';

export const routes: Routes = [
  { path: '', redirectTo: 'list', pathMatch: 'full' },
  { path: 'list', component: ProductsList },

];
