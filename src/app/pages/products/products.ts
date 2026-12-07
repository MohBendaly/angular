import { Component, OnInit, OnDestroy, inject, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { CartService } from '../../services/cartservice';
import { CommonModule, NgFor } from '@angular/common';
import { Header } from '../../components/header/header';
import { Subscription } from 'rxjs'; 
import { Product, ProductService } from '../../services/product.service'; // Assurez-vous que ProductService est bien importé
import { AuthService } from '../../services/auth.service';
import { categoryProductMap, getCategoryLabel } from '../../data/category-map';
import { OrderService } from '../../services/serviceorder';
import { RecommendationService } from '../../services/recommendation.service';
import { FormsModule } from '@angular/forms';

// Interface locale pour gérer la quantité à ajouter
interface ProductWithQuantity extends Product {
  quantityToAdd: number;
  selected?: boolean;
}

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, Header, FormsModule, NgFor, RouterModule],
  templateUrl: './products.html',
  styleUrls: ['./products.css']
})
export class Products implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private cartservice = inject(CartService);
  private router = inject(Router);
  private productService = inject(ProductService);
  public authService = inject(AuthService);
  private orderService = inject(OrderService);
  private recommendationService = inject(RecommendationService);
  private cdr = inject(ChangeDetectorRef); // Pour forcer le rafraîchissement

  // Recommandations
  showRecommendations = false;
  loadingRecommendations = false;
  recommendedProducts: ProductWithQuantity[] = [];
  recommendationError: string | null = null;

  filteredProducts: ProductWithQuantity[] = [];
  loading = true;
  error: string | null = null;
  categoryLabel: string = '';
  produit: any[] = [];

  private queryParamsSubscription: Subscription | undefined; // For cleanup
  currentParams: any; // Pour stocker les paramètres actuels

  constructor() {} // Constructeur vide car on utilise inject()
  
  ngOnInit() {
    console.log('🔍 ngOnInit appelé');
    this.queryParamsSubscription = this.route.queryParams.subscribe((params) => {
      this.currentParams = params; // Stocker les paramètres pour le bouton "Réessayer"
      console.log('📌 QueryParams reçus :', params);
      this.loadProducts(params);
    });
  }

  ngOnDestroy(): void {
    this.queryParamsSubscription?.unsubscribe();
  }

  loadProducts(params: any) {
    console.log('loadProducts method called with params:', params);

    const categoryId = Number(params['categoryId']);
    if (!Number.isNaN(categoryId) && categoryId > 0) {
      const categoryProductIds = categoryProductMap[categoryId] || [];
      console.log('loadProducts: Detected categoryId in query params:', categoryId, '-> ids:', categoryProductIds);
      this.loadProductsByIds(categoryProductIds);
      this.categoryLabel = getCategoryLabel(categoryId);
      return;
    }

    const idsParam = params['ids'];
    if (idsParam) {
      const ids = idsParam.split(',').map((id: string) => Number(id));
      console.log('loadProducts: Detected IDs in query params:', ids);
      this.loadProductsByIds(ids);
      this.categoryLabel = '';
    } else {
      console.log('loadProducts: No IDs in query params, loading all products.');
      this.loadAllProducts();
      this.categoryLabel = '';
    }
  }

  // Use shared categoryProductMap and label functions from data/category-map.ts

  loadAllProducts() {
    this.loading = true;
    this.error = null;
    console.log('loadAllProducts method called. Setting loading to true.');
    this.productService.getAllProducts().subscribe({
    next: (data: Product[]) => {
      this.filteredProducts = data.map(p => ({ ...p, quantityToAdd: 1, selected: false }));
      this.loading = false;
      console.log('loadAllProducts: Products received successfully:', data);
      console.log('loadAllProducts: Loading set to false. filteredProducts length:', this.filteredProducts.length);
      this.cdr.detectChanges(); // Force le rafraîchissement de l'interface
    },
    error: (err) => {
      console.error('loadAllProducts: Error loading products:', err);
      this.error = "Erreur lors du chargement des produits.";
      this.loading = false;
      this.filteredProducts = []; // Ensure no products are shown on error
    }
  });
}

  loadProductsByIds(ids: number[]) {
    this.loading = true;
    this.error = null;
    console.log('loadProductsByIds method called with IDs:', ids, '. Setting loading to true.');
    this.productService.getProductsByIds(ids).subscribe({
    next: (data: Product[]) => {
      this.filteredProducts = data.map(p => ({ ...p, quantityToAdd: 1, selected: false }));
      this.loading = false;
      console.log('loadProductsByIds: Products received successfully:', data);
      console.log('loadProductsByIds: Loading set to false. filteredProducts length:', this.filteredProducts.length);
      this.cdr.detectChanges(); // Force le rafraîchissement de l'interface
    },
    error: (err) => {
      console.error('loadProductsByIds: Error loading products by IDs:', err);
      this.error = "Erreur lors du filtrage des produits.";
      this.loading = false;
      this.filteredProducts = []; // Ensure no products are shown on error
    }
  });
}

  onImageError(event: Event): void {
  const img = event.target as HTMLImageElement;
  // Utilise une image de remplacement encodée en Base64 pour éviter les erreurs 404.
  // C'est une petite image grise avec un point d'interrogation.
  img.src = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIiB2aWV3Qm94PSIwIDAgMTAwIDEwMCI+PHJlY3Qgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiIGZpbGw9IiNlMGUwZTAiLz48dGV4dCB4PSI1MCUiIHk9IjUwJSIgZm9udC1zaXplPSI0MCIgZmlsbD0iI2EwYTBiMiIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPz88L3RleHQ+PC9zdmc+';
  console.warn('Image produit non disponible, remplacement par une image par défaut.');
}
                                                               
  // ---------- Recommandations ----------

  /** Bascule l'affichage des recommandations et les charge au premier affichage. */
  toggleRecommendations(): void {
    this.showRecommendations = !this.showRecommendations;
    if (this.showRecommendations && this.recommendedProducts.length === 0) {
      this.loadRecommendations();
    }
  }

  /** Charge les recommandations basées sur le panier. */
  loadRecommendations(): void {
    this.loadingRecommendations = true;
    this.recommendationError = null;
    this.recommendationService.getRecommendations().subscribe({
      next: (products: Product[]) => {
        this.recommendedProducts = products.map(p => ({ ...p, quantityToAdd: 1, selected: false }));
        this.loadingRecommendations = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erreur lors du chargement des recommandations :', err);
        this.recommendationError = 'Impossible de charger les recommandations pour le moment.';
        this.loadingRecommendations = false;
      }
    });
  }

  // ---------- Panier / commande ----------

 addToCart(product: ProductWithQuantity) {
  console.log(`📦 Ajout au panier : ${product.quantityToAdd} x ${product.nom}`);
  if (!product || !product.id) {
    console.error("Le produit ou l'ID du produit est manquant", product);
    alert("Impossible d'ajouter le produit : données manquantes.");
    return;
  }

  if (product.quantityToAdd < 1 || !Number.isInteger(product.quantityToAdd)) {
    alert("Veuillez entrer une quantité valide (nombre entier supérieur à 0).");
    product.quantityToAdd = 1; // Réinitialiser à 1
    return;
  }

  this.cartservice.addToCart(product.id, product.quantityToAdd).subscribe({
    next: (response) => {
      console.log('✅ Ajouté au panier :', response);
      alert(`"${product.quantityToAdd} x ${product.nom}" a été ajouté au panier !`);

      this.cartservice.getCartItems().subscribe({
        next: (items: any[]) => {
          console.log('📦 Panier après ajout :', items.length, 'articles');
        },
        error: (err: HttpErrorResponse) => {
          console.error('Erreur lors du chargement du panier :', err);
        }
      });
    },
    error: (err: HttpErrorResponse) => {
      console.error('Erreur lors de l\'ajout :', err);
      const errorBody = err.error && typeof err.error === 'object' ? JSON.stringify(err.error) : err.error;
      const errorMessage = err.status
        ? `Erreur ${err.status} : ${errorBody || err.message || 'Une erreur est survenue lors de l\'ajout au panier.'}`
        : err.message || 'Une erreur est survenue lors de l\'ajout au panier.';
      alert(errorMessage);
    }
  });
}
increaseQuantity(product: ProductWithQuantity) {
  product.quantityToAdd = (product.quantityToAdd || 1) + 1;
}

decreaseQuantity(product: ProductWithQuantity) {
  if (product.quantityToAdd > 1) {
    product.quantityToAdd = (product.quantityToAdd || 1) - 1;
  }
}

  buyNow(product: ProductWithQuantity) {
    console.log(`🛒 Achat immédiat : ${product.quantityToAdd} x ${product.nom}`);
    if (!product || !product.id || !product.prix) {
      alert("Impossible de commander ce produit : données invalides.");
      return;
    }

    if (product.quantityToAdd < 1 || !Number.isInteger(product.quantityToAdd)) {
      alert("Veuillez sélectionner une quantité valide.");
      return;
    }

    const orderData = {
      userId: this.authService.getUserId() ?? 1, // ID de l'utilisateur connecté
      total: product.prix * product.quantityToAdd,
      items: [{
        produitId: product.id,
        quantite: product.quantityToAdd,
        prix: product.prix
      }]
    };

    this.orderService.createOrder(orderData).subscribe({
      next: (order) => {
        console.log('✅ Commande rapide créée :', order);
        this.router.navigate(['/order', order.id]);
      },
      error: (err) => {
        console.error('❌ Erreur lors de la commande rapide :', err);
        alert('Une erreur est survenue lors de la création de votre commande.');
      }
    });
  }
}
