// header.ts
import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './header.html',
  styleUrls: ['./header.css']
})
export class Header {
  public authService = inject(AuthService);
  public isLoggedIn$ = this.authService.isLoggedIn$;
  currentUrl = '';

  links = [
    { label: 'Accueil', route: '/home' },
    { label: 'Produits', route: '/produits/all', hideOnHome: true },
    { label: 'Panier', route: '/cart' },
    { label: 'Mes Commandes', route: '/order' },
    { label: 'Chat', route: '/chat' },
  ];

  constructor(private router: Router) {
    this.currentUrl = this.router.url;
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.currentUrl = event.urlAfterRedirects;
        // Debug
        console.log('📍 URL:', this.currentUrl);
        this.authService.checkAuthStatus(); // Rafraîchir le statut
      }
    });
  }

  get isHome(): boolean {
    return this.currentUrl === '/home' || this.currentUrl === '/';
  }

  get isRegister(): boolean {
    return this.currentUrl.startsWith('/register');
  }

  get isLogin(): boolean {
    return this.currentUrl === '/login';
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/register']);
  }

  get displayedLinks() {
    return this.links.filter(link => !link.hideOnHome || !this.isHome);
  }
}