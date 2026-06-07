import { Component } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from './core/services/auth';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent {
  /** Mientras `ready$` no emita true, mostramos el splash. */
  readonly ready$: Observable<boolean>;

  constructor(private authService: AuthService) {
    this.ready$ = this.authService.ready$;
  }
}