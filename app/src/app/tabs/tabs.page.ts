import { Component, OnInit } from '@angular/core';
import { AuthService } from '../core/services/auth';

@Component({
  selector: 'app-tabs',
  templateUrl: 'tabs.page.html',
  styleUrls: ['tabs.page.scss'],
  standalone: false,
})
export class TabsPage implements OnInit {
  isDonor: boolean = false;
  isReceptor: boolean = false;
  isPollinator: boolean = false;

  constructor(private authService: AuthService) {}

  ngOnInit() {
    this.authService.session$.subscribe(async (session) => {
      if (session) {
        try {
          const profile = await this.authService.getCurrentProfile().toPromise();
          if (profile) {
            this.isDonor = profile.role === 'donor';
            this.isReceptor = profile.role === 'receptor';
            this.isPollinator = profile.role === 'pollinator';
          }
        } catch (error) {
          console.error('Error fetching user profile in TabsPage:', error);
        }
      } else {
        this.isDonor = false;
        this.isReceptor = false;
        this.isPollinator = false;
      }
    });
  }
}
