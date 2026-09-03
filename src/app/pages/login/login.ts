import { Component, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Header } from '../../components/header/header';
import { AuthService } from '../../services/auth.service';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';


@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    Header,
  ],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class Login {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);

  form: FormGroup;
  error: string | null = null;

  constructor() {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });
  }

  submit(): void {
    if (this.form.invalid) return;

    this.error = null;
    this.authService.login(this.form.value).subscribe({
      next: () => {
        const role = this.authService.getStoredRole();
        console.log('✅ Login réussi, token localStorage:', localStorage.getItem('token'));
        console.log('👤 Rôle connecté :', role);

        if (role === 'ADMIN') {
          this.router.navigate(['/home']);
          return;
        }

        this.router.navigate(['/home']);
      },
      error: (err: HttpErrorResponse) => {
        console.error('Erreur de connexion:', err);
        if (err.status === 401 || err.status === 403) {
          this.error = 'Email ou mot de passe incorrect.';
        } else {
          this.error = 'Une erreur est survenue. Veuillez réessayer.';
        }
      }
    });
  }
}