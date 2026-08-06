import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Header } from '../../components/header/header';
import { getCategoryCount as getCountFromMap } from '../../data/category-map';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, Header],
  templateUrl: './home.html',
  styleUrls: ['./home.css'],
})
export class Home {
  searchQuery = '';

  categories = [
    { id: 1, titre: 'vêtement', description: 'Tenues et accessoires tendance', produits: [1] },
    { id: 2, titre: 'console nintendo', description: 'Consoles et jeux Nintendo populaires', produits: [5, 6] },
    { id: 3, titre: 'console playstation', description: 'Jeux et accessoires PlayStation', produits: [2] },
  ];

  featuredProducts = [
  { id: 1, nom: 'vêtement', description: 'chaussure', prix: 50, imageUrl: 'chaussure.jpg' },
  { id: 2, nom: 'console', description: 'ps2', prix: 150, imageUrl: 'ps2.jpg' },
  { id: 5, nom: 'wiiu', description: 'nintendo', prix: 200, imageUrl: 'wiiu.jpg' },
  { id: 6, nom: 'wii', description: 'nintendo', prix: 100, imageUrl: 'Wii.png' },
];

  filteredCategories = [...this.categories];
  filteredProducts = [...this.featuredProducts];

  getCategoryCount(categoryId: number): number {
    return getCountFromMap(categoryId);
  }

  constructor(private router: Router) {}

filterByCategory(categoryId: number): void {
  console.log('🔍 Catégorie ID :', categoryId);
  this.router.navigate(['/produits/all'], { 
    queryParams: { categoryId: categoryId } 
  });
}

  onSearch() {
  const query = this.searchQuery.trim().toLowerCase();
  if (!query) {
    this.filteredCategories = [...this.categories];
    this.filteredProducts = [...this.featuredProducts];
    return;
  }

  this.filteredCategories = this.categories.filter(cat =>
    cat.titre.toLowerCase().includes(query)
  );

  // ✅ Correction : filtrer les produits par nom ou description
  this.filteredProducts = this.featuredProducts.filter(product =>
    product.nom.toLowerCase().includes(query) ||
    product.description.toLowerCase().includes(query)
  );
}

  heroTitre = 'Bienvenue sur notre boutique';
  heroSousTitre = 'Trouvez rapidement vos produits préférés et profitez des meilleures offres.';
  heroBoutonTexte = 'Voir tous les produits';
  heroBoutonRoute = '/produits/all';

  navLinks = [
    { label: 'Accueil', route: '/home' },
    { label: 'Panier', route: '/cart' },
    { label: 'Chat', route: '/chat' },
    { label: 'Connexion', route: '/login' },
    { label: 'Inscription', route: '/register' },
  ];

  searchPlaceholder = 'Chercher un produit...';
}
