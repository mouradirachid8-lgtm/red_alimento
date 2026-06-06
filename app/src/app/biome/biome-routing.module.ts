import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { BiomePage } from './biome.page';

const routes: Routes = [
  {
    path: '',
    component: BiomePage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class BiomePageRoutingModule {}
