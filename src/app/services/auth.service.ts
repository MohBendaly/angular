import { Injectable } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly loggedInSubject = new BehaviorSubject<boolean>(false);
  readonly isLoggedIn$ = this.loggedInSubject.asObservable();

  constructor(private http: HttpClient) {
    this.checkAuthStatus();
  }

  checkAuthStatus(): void {
    const token = localStorage.getItem('token');
    this.loggedInSubject.next(!!token);
  }
  
  login(credentials: { email: string; password: string }): Observable<any> {
    return this.http.post<any>('http://localhost:8080/api/auth/login', credentials, {
      observe: 'response'
    }).pipe(
      tap((response: HttpResponse<any>) => {
        const res = response.body;
        let token = res?.token;
        
        // Try to get token from different sources
        if (!token) {
          // Try from Authorization header
          token = response.headers.get('Authorization')?.replace('Bearer ', '');
        }
        
        // If response contains user data without explicit token field, create a token from user ID
        if (!token && res?.id) {
          token = btoa(JSON.stringify({ id: res.id, email: res.email, role: res.role }));
        }
        
        if (token) {
          localStorage.setItem('token', token);
          this.loggedInSubject.next(true);
          console.log('✅ Token sauvegardé:', token.substring(0, 20) + '...');
        } else {
          console.warn('⚠️ Pas de token trouvé dans la réponse');
        }
      })
    );
  }

  getStoredRole(): string | null {
  const token = localStorage.getItem('token');
  if (!token) {
    return null;
  }

  try {
    const parts = token.split('.');
    let base64Payload = '';

    if (parts.length === 3) {
      // It's a standard JWT (header.payload.signature)
      base64Payload = parts[1];
    } else if (parts.length === 1) {
      // It's the fallback base64 string generated in login()
      base64Payload = parts[0];
    } else {
      return null;
    }

    // Fix URL-safe base64 encoding (- to +, _ to /) and add padding (=)
    let base64 = base64Payload.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4 !== 0) {
      base64 += '=';
    }

    // Safely decode UTF-8 JSON payload
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );

    const payload = JSON.parse(jsonPayload);
    return payload.role || payload.roles?.[0] || null;
  } catch (e) {
    console.error('Error decoding token:', e);
    return null;
  }
}

  isAdmin(): boolean {
    const role = this.getStoredRole();
    if (!role) return false;
    // Gère les formats : 'ADMIN', 'ROLE_ADMIN', 'admin', 'role_admin'
    return role.toUpperCase() === 'ADMIN' || role.toUpperCase() === 'ROLE_ADMIN';
  }

  /** Décode le payload du token (JWT ou fallback base64) et le retourne, ou null. */
  private getDecodedToken(): any | null {
    const token = localStorage.getItem('token');
    if (!token) {
      return null;
    }

    try {
      const parts = token.split('.');
      let base64Payload = '';

      if (parts.length === 3) {
        base64Payload = parts[1];
      } else if (parts.length === 1) {
        base64Payload = parts[0];
      } else {
        return null;
      }

      let base64 = base64Payload.replace(/-/g, '+').replace(/_/g, '/');
      while (base64.length % 4 !== 0) {
        base64 += '=';
      }

      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );

      return JSON.parse(jsonPayload);
    } catch (e) {
      console.error('Error decoding token:', e);
      return null;
    }
  }

  /** ID de l'utilisateur connecté, décodé du token (payload.id / userId / sub). */
  getUserId(): number | null {
    const payload = this.getDecodedToken();
    if (!payload) return null;

    const id = payload.id ?? payload.userId ?? payload.sub;
    if (id === undefined || id === null) {
      console.warn('⚠️ Aucun ID utilisateur trouvé dans le token');
      return null;
    }
    const numericId = Number(id);
    return Number.isFinite(numericId) ? numericId : null;
  }

  logout(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    console.log('🔍 AuthService.logout called');
    this.loggedInSubject.next(false);
     console.log('🔍 isLoggedIn set to false');
  }

  isLoggedIn(): boolean {
    return this.loggedInSubject.value;
  }
  
}