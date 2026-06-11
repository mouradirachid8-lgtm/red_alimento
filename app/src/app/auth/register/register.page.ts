import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from 'src/app/core/services/auth';
import { Role, SignupPayload } from 'src/app/models';

interface RoleOption {
  value: Role;
  title: string;
  subtitle: string;
  icon: string;
}

@Component({
  selector: 'app-register',
  templateUrl: './register.page.html',
  styleUrls: ['./register.page.scss'],
  standalone: false,
})
export class RegisterPage implements OnInit {
  form!: FormGroup;
  loading = false;
  errorMessage: string | null = null;

  /** Opciones de rol mostradas en las tarjetas seleccionables. */
  readonly roleOptions: RoleOption[] = [
    {
      value: 'donor',
      title: 'Soy un Donante',
      subtitle: '(Comercio o Productor)',
      icon: 'storefront-outline',
    },
    {
      value: 'pollinator',
      title: 'Soy un Polinizador',
      subtitle: '(Voluntario o Repartidor)',
      icon: 'sync-circle-outline',
    },
    {
      value: 'receptor',
      title: 'Soy un Receptor',
      subtitle: '(ONG o Banco de Alimentos)',
      icon: 'hand-left-outline',
    },
  ];

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      role: ['pollinator' as Role, Validators.required],
      name: ['', [Validators.required, Validators.minLength(2)]],
      location: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
    });
  }

  selectRole(role: Role): void {
    this.form.patchValue({ role });
  }

  isRoleSelected(role: Role): boolean {
    return this.form.value.role === role;
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.errorMessage = null;

    const payload: SignupPayload = this.form.value;

    this.authService.signup(payload).subscribe({
      next: () => {
        this.loading = false;
        // Tras signup, Supabase deja la sesión activa automáticamente
        this.router.navigate(['/tabs/biome']);
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage =
          err?.message ?? 'No se ha podido completar el registro. Inténtalo de nuevo.';
      },
    });
  }
}