import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { CancelLotPage } from './cancel-lot.page';

const routes: Routes = [
  { path: '', component: CancelLotPage }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CancelLotPageRoutingModule {}