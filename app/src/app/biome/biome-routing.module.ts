import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { BiomePage } from './biome.page';

const routes: Routes = [
  {
    path: '',
    component: BiomePage
  },
  {
    path: 'lot/:id',
    loadChildren: () => import('./lot-detail/lot-detail.module').then(m => m.LotDetailPageModule)
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class BiomePageRoutingModule {}
