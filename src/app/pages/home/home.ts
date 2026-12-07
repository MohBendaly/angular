import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Header } from '../../components/header/header';
import { ProductService, Product } from '../../services/product.service';
import { categoryProductMap, getCategoryCount } from '../../data/category-map';

interface Category {
  id: number;
  titre: string;
  description: string;
  produits?: Product[];
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, Header],
  templateUrl: './home.html',
  styleUrls: ['./home.css']
})
export class Home implements OnInit {
  private router = inject(Router);
  private productService = inject(ProductService);

  // Hero
  heroTitre = 'Bienvenue sur Commerce';
  heroSousTitre = 'Découvrez notre sélection de consoles et accessoires gaming';
  heroBoutonTexte = 'Voir les produits';
  heroBoutonRoute = '/produits/all';

  // Recherche
  searchQuery = '';
  searchPlaceholder = 'Rechercher un produit...';
  filteredProducts: Product[] = [];

  // Catégories
  categories: Category[] = [
    { id: 1, titre: 'Xbox', description: 'Consoles et accessoires Xbox' },
    { id: 2, titre: 'Nintendo', description: 'Consoles et accessoires Nintendo' },
    { id: 3, titre: 'PlayStation', description: 'Consoles et accessoires PlayStation' },
  ];
  filteredCategories: Category[] = [];

  allProducts: Product[] = [];

  ngOnInit(): void {
  this.productService.getAllProducts().subscribe({
    next: (products) => {
      console.log('Produits reçus :', products);
      console.log('categoryProductMap :', categoryProductMap);

      // Si l'API renvoie { products: [...] }, adaptez ici :
      const list = Array.isArray(products) ? products : (products as any)?.products ?? [];
      this.allProducts = list;

      this.filteredCategories = this.categories.map(cat => {
        const ids: number[] = categoryProductMap?.[cat.id] || [];
        const produits: Product[] = list.filter((p: Product) =>
          ids.map(Number).includes(Number(p.id))
        );
        return { ...cat, produits };
      });

      console.log('filteredCategories :', this.filteredCategories);
    },
    error: (err) => {
      console.error('Erreur chargement produits :', err);
      this.filteredCategories = this.categories;
    }
  });
}

  getCategoryCount(categoryId: number): number {
    return getCategoryCount(categoryId);
  }

  filterByCategory(categoryId: number): void {
    const ids = categoryProductMap[categoryId] || [];
    this.router.navigate(['/products'], { queryParams: { categoryId } });
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.src = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIiB2aWV3Qm94PSIwIDAgMTAwIDEwMCI+PHJlY3Qgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiIGZpbGw9IiNlMGUwZTAiLz48dGV4dCB4PSI1MCUiIHk9IjUwJSIgZm9udC1zaXplPSI0MCIgZmlsbD0iI2EwYTBiMiIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPz88L3RleHQ+PC9zdmc+';
  }

  onSearch(): void {
    const query = this.searchQuery.trim().toLowerCase();
    if (!query) {
      this.filteredProducts = [];
      return;
    }
    this.filteredProducts = this.allProducts.filter(
      (p) =>
        p.nom.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query)
    );
  }
}
