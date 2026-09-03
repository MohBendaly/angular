// header.ts - Version simplifiée et corrigée
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './header.html',
  styleUrls: ['./header.css']
})
export class Header implements OnInit {
  public authService = inject(AuthService);
  public isLoggedIn$ = this.authService.isLoggedIn$;
  currentUrl = '';

  userLinks = [
    { label: 'Accueil', route: '/home' },
    { label: 'Produits', route: '/produits/all', hideOnHome: true },
    { label: 'Panier', route: '/cart' },
    { label: 'Mes Commandes', route: '/order' },
    { label: 'Chat', route: '/chat' },
  ];

  adminLinks = [
    { label: 'Accueil', route: '/home' },
    { label: 'Produits', route: '/produits/all', hideOnHome: true },
    { label: 'Panier', route: '/cart' },
    { label: 'Mes Commandes', route: '/order' },
    { label: 'Chat', route: '/chat' },
    { label: 'Administration', route: '/admin' },
  ];

  constructor(private router: Router) {
    this.currentUrl = this.router.url;
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.currentUrl = event.urlAfterRedirects;
        this.authService.checkAuthStatus();
      }
    });
  }

  ngOnInit(): void {
    this.authService.checkAuthStatus();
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

  get isAuthPage(): boolean {
    return this.isLogin || this.isRegister;
  }

  logout = () => {
  console.log('🔍 Logout button clicked');
  
  this.authService.logout();
  console.log('🔍 isLoggedIn set to false');
  
  this.router.navigate(['/register']).then(() => {
    console.log('🔍 Navigation to register complete');
    
    window.location.reload(); 
  });
}

  get displayedLinks() {
    // Si sur page d'auth, afficher tous les liens (sauf ceux cachés sur home)
    if (this.isAuthPage) {
      const links = this.authService.isAdmin() ? this.adminLinks : this.userLinks;
      return links.filter(link => !link.hideOnHome || !this.isHome);
    }
    
    const links = this.authService.isAdmin() ? this.adminLinks : this.userLinks;
    return links.filter(link => !link.hideOnHome || !this.isHome);
  }

}