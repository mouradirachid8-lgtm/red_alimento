import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { LotDetailPageRoutingModule } from './lot-detail-routing.module';

import { LotDetailPage } from './lot-detail.page';
import { SelectReceptorModalComponent } from './select-receptor-modal/select-receptor-modal.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    LotDetailPageRoutingModule
  ],
  declarations: [LotDetailPage, SelectReceptorModalComponent]
})
export class LotDetailPageModule {}
