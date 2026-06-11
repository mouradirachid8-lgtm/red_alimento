import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';

import { WagglePageRoutingModule } from './waggle-routing.module';
import { WagglePage } from './waggle.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    WagglePageRoutingModule,
  ],
  declarations: [WagglePage],
})
export class WagglePageModule {}
