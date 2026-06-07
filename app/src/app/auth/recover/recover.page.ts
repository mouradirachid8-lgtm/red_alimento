import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService } from 'src/app/core/services/auth';

@Component({
  selector: 'app-recover',
  templateUrl: './recover.page.html',
  styleUrls: ['./recover.page.scss'],
  standalone: false,
})
export class RecoverPage implements OnInit {
  form!: FormGroup;
  loading = false;
  successMessage: string | null = null;
  errorMessage: string | null = null;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
    });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.errorMessage = null;
    this.successMessage = null;

    const { email } = this.form.value;

    this.authService.sendPasswordRecovery(email).subscribe({
      next: () => {
        this.loading = false;
        this.successMessage =
          'Te hemos enviado un enlace de recuperación. Revisa tu bandeja de entrada.';
        this.form.reset();
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage =
          err?.message ?? 'No se ha podido enviar el enlace de recuperación.';
      },
    });
  }
}