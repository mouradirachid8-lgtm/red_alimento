import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { CancelLotPageRoutingModule } from './cancel-lot-routing.module';
import { CancelLotPage } from './cancel-lot.page';

@NgModule({
  imports: [CommonModule, FormsModule, IonicModule, CancelLotPageRoutingModule],
  declarations: [CancelLotPage]
})
export class CancelLotPageModule {}