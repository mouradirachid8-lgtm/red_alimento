import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { MyLotsPage } from './my-lots.page';

const routes: Routes = [
  {
    path: '',
    component: MyLotsPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class MyLotsPageRoutingModule {}