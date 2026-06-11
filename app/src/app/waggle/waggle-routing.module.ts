import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { WagglePage } from './waggle.page';

const routes: Routes = [
  { path: '', component: WagglePage },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class WagglePageRoutingModule {}
