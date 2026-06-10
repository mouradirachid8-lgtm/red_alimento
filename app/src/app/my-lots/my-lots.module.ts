import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { MyLotsPageRoutingModule } from './my-lots-routing.module';

import { MyLotsPage } from './my-lots.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    IonicModule,
    MyLotsPageRoutingModule
  ],
  declarations: [MyLotsPage]
})
export class MyLotsPageModule {}