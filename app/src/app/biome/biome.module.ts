import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';
import { RouterModule } from '@angular/router';

import { BiomePageRoutingModule } from './biome-routing.module';

import { BiomePage } from './biome.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    RouterModule,
    BiomePageRoutingModule
  ],
  declarations: [BiomePage]
})
export class BiomePageModule {}
