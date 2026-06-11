import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TabsPage } from './tabs.page';

const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    children: [
      {
        path: 'biome',
        loadChildren: () => import('../biome/biome.module').then(m => m.BiomePageModule)
      },
      {
        path: 'handshake',
        loadChildren: () => import('../handshake/handshake.module').then(m => m.HandshakePageModule)
      },
      {
        path: 'impact',
        loadChildren: () => import('../impact/impact.module').then(m => m.ImpactPageModule)
      },
      {
        path: 'waggle',
        loadChildren: () => import('../waggle/waggle.module').then(m => m.WagglePageModule)
      },
      {
        path: 'create',
        loadChildren: () => import('../create/create.module').then(m => m.CreatePageModule)
      },
      {
        path: 'my-lots',
        loadChildren: () => import('../my-lots/my-lots.module').then(m => m.MyLotsPageModule)
      },
      {
        path: 'cancel-lot',
        loadChildren: () => import('../cancel-lot/cancel-lot.module').then(m => m.CancelLotPageModule)
      },
      {
        path: 'ngo-locations',
        loadChildren: () => import('../ngo-locations/ngo-locations.module').then(m => m.NgoLocationsPageModule)
      },
      {
        path: '',
        redirectTo: '/tabs/biome',
        pathMatch: 'full'
      }
    ]
  },
  {
    path: '',
    redirectTo: '/tabs/biome',
    pathMatch: 'full'
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
})
export class TabsPageRoutingModule {}
