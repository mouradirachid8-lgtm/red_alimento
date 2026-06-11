import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { NgoLocationsPage } from './ngo-locations.page';

const routes: Routes = [
  {
    path: '',
    component: NgoLocationsPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class NgoLocationsPageRoutingModule {}
