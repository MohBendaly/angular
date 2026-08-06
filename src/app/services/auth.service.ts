import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, tap, Observable } from 'rxjs';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private loggedInSubject = new BehaviorSubject<boolean>(this.hasToken());
  public isLoggedIn$ = this.loggedInSubject.asObservable();

  private hasToken(): boolean {
    if (typeof localStorage === 'undefined') return false;
    const token = localStorage.getItem('token');
    console.log('🔍 Token trouvé :', token);
    return !!token;
  }

  constructor() {
    this.checkAuthStatus();
  }

  public checkAuthStatus(): void {
    const token = localStorage.getItem('token');
    const isLoggedIn = !!token;
    this.loggedInSubject.next(isLoggedIn);
    console.log('🔐 Auth status:', isLoggedIn);
  }

  // Méthode de connexion
  login(credentials: any): Observable<any> {
    return this.http.post<any>('http://localhost:8080/api/auth/login', credentials).pipe(
      tap(response => {
        console.log('🔐 AuthService.login response:', response);
        const token = response?.token ?? response?.accessToken;
        const userId = response?.userId ?? response?.id;

        if (token) {
          localStorage.setItem('token', token);
          this.checkAuthStatus();
        }

        if (userId) {
          localStorage.setItem('userId', String(userId));
        }

        console.log('✅ Token stocké, état connecté:', !!localStorage.getItem('token'));
      })
    );
  }

  // Méthode de déconnexion
  logout(): void {
    // Supprimer les informations de l'utilisateur du localStorage
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    
    this.loggedInSubject.next(false);
    
    // Redirection automatique
    this.router.navigate(['/login']);
    console.log('Déconnexion réussie, redirection vers /login');
  }

  getUserId(): string | null {
    return localStorage.getItem('userId');
  }
}

 

