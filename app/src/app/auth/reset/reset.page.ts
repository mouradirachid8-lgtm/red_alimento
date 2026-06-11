import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from 'src/app/core/services/auth';

@Component({
  selector: 'app-reset',
  templateUrl: './reset.page.html',
  styleUrls: ['./reset.page.scss'],
  standalone: false,
})
export class ResetPage implements OnInit {
  form!: FormGroup;
  loading = false;
  successMessage: string | null = null;
  errorMessage: string | null = null;

  /** True cuando ya hemos verificado que hay sesión de recovery. */
  sessionReady = false;

  /** True si NO había sesión válida al cargar (token inválido o expirado). */
  invalidLink = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {}

  async ngOnInit(): Promise<void> {
    this.form = this.fb.group(
      {
        password: ['', [Validators.required, Validators.minLength(6)]],
        confirmPassword: ['', Validators.required],
      },
      { validators: this.passwordsMatchValidator }
    );

    // Esperamos a que el SDK procese el token de la URL y, si era válido,
    // tenga una sesión activa. Si no hay sesión, el enlace era inválido o
    // ya expiró.
    await this.authService.waitUntilReady();
    this.sessionReady = true;

    if (!this.authService.isAuthenticatedSync()) {
      this.invalidLink = true;
    }
  }

  /** Validator que comprueba que password y confirmPassword coinciden. */
  private passwordsMatchValidator(group: FormGroup) {
    const password = group.get('password')?.value;
    const confirm = group.get('confirmPassword')?.value;
    return password === confirm ? null : { passwordsMismatch: true };
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.errorMessage = null;
    this.successMessage = null;

    const { password } = this.form.value;

    this.authService.updatePassword(password).subscribe({
      next: () => {
        this.loading = false;
        this.successMessage =
          'Contraseña actualizada correctamente. Redirigiendo al login...';
        // Cerramos la sesión temporal de recovery y vamos al login
        this.authService.logout().subscribe(() => {
          setTimeout(() => this.router.navigate(['/auth/login']), 1500);
        });
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage =
          err?.message ?? 'No se ha podido actualizar la contraseña.';
      },
    });
  }
}