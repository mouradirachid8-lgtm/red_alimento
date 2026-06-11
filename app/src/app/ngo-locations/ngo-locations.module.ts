import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { NgoLocationsPageRoutingModule } from './ngo-locations-routing.module';

import { NgoLocationsPage } from './ngo-locations.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    NgoLocationsPageRoutingModule
  ],
  declarations: [NgoLocationsPage]
})
export class NgoLocationsPageModule {}
