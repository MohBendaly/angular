import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, Observable, of } from 'rxjs';
import { map, catchError, switchMap } from 'rxjs/operators';
import { ProductService, Product } from './product.service';
import { CartService, CartItems } from './cartservice';
import { AuthService } from './auth.service';
import { categoryProductMap } from '../data/category-map';

/** Réponse de l'API Flask /recommend/<user_id> */
interface RecommendationResponse {
  success: boolean;
  user_id: number;
  total?: number;
  message?: string;
  recommendations?: any[]; // produits complets ou identifiants
}

/**
 * Service de recommandation.
 * Appelle l'API Flask (http://localhost:5000/recommend/<user_id>).
 * En cas d'indisponibilité ou d'utilisateur non connecté, retombe
 * sur une recommandation locale basée sur le panier.
 */
@Injectable({ providedIn: 'root' })
export class RecommendationService {
  private http = inject(HttpClient);
  private productService = inject(ProductService);
  private cartService = inject(CartService);
  private authService = inject(AuthService);

  private flaskApiUrl = 'http://127.0.0.1:5000';

  /** Nombre maximum de recommandations renvoyées. */
  private readonly MAX_RECOMMENDATIONS = 6;

  /**
   * Renvoie une liste de produits recommandés pour l'utilisateur courant.
   */
  getRecommendations(): Observable<Product[]> {
    const userId = this.authService.getUserId();
    if (userId) {
      return this.getFromFlaskApi(userId).pipe(
        catchError(() => this.getLocalRecommendations())
      );
    }
    return this.getLocalRecommendations();
  }

  /** Appelle l'API Flask et traduit sa réponse en Product[]. */
  private getFromFlaskApi(userId: number): Observable<Product[]> {
    return this.http.get<RecommendationResponse>(`${this.flaskApiUrl}/recommend/${userId}`).pipe(
      map(res => {
        const ids = this.extractProductIds(res);
        return ids;
      }),
      switchMap(ids => {
        // Identifiants seuls -> on récupère les produits correspondants
        if (ids.length > 0) {
          return this.productService.getProductsByIds(ids.slice(0, this.MAX_RECOMMENDATIONS));
        }
        // Sinon : réponse vide, repli local
        return this.getLocalRecommendations();
      }),
      catchError((err) => {
        console.warn('API Flask de recommandation indisponible, repli local :', err);
        return this.getLocalRecommendations();
      })
    );
  }

  /**
   * Extrait la liste de produits depuis la réponse Flask.
   * Gère les produits complets (objets) comme les simples identifiants.
   */
  private extractProductIds(res: RecommendationResponse): number[] {
    const recos = res.recommendations || [];
    if (recos.length === 0) {
      return [];
    }

    // Cas 1 : objets produit complets -> on ne garde que l'identifiant
    // (les détails sont rechargés depuis le backend Spring pour être
    // cohérents avec l'affichage existant).
    return recos
      .map(r => {
        if (r == null) {
          return NaN;
        }
        if (typeof r === 'object') {
          return Number(r.id ?? r.produit_id ?? r.produitId);
        }
        return Number(r);
      })
      .filter(id => !Number.isNaN(id));
  }

  /**
   * Recommandation locale (repli) : produits des mêmes catégories
   * que le panier, non présents dans le panier.
   */
  private getLocalRecommendations(): Observable<Product[]> {
    return forkJoin({
      products: this.productService.getAllProducts(),
      cart: this.cartService.getCartItems()
    }).pipe(
      map(({ products, cart }) => this.buildLocalRecommendations(products, cart))
    );
  }

  /**
   * Calcule les recommandations locales à partir des produits et du panier.
   * Public et pur, pour être facilement testable.
   */
  buildLocalRecommendations(products: Product[], cart: CartItems[]): Product[] {
    if (!products || products.length === 0) {
      return [];
    }

    // 1. Trouver les catégories des produits du panier
    const cartProductIds = new Set<number>(
      (cart || []).map(item => Number(item.produit?.id)).filter(id => !Number.isNaN(id))
    );

    const preferredCategories = new Set<number>();
    for (const [categoryId, ids] of Object.entries(categoryProductMap)) {
      const inCart = (ids || []).some(id => cartProductIds.has(Number(id)));
      if (inCart) {
        preferredCategories.add(Number(categoryId));
      }
    }

    // 2. Si le panier est vide, toutes les catégories sont éligibles
    const allCategories = cartProductIds.size === 0;

    const recommendations = products.filter(p => {
      const id = Number(p.id);
      // Exclure les produits déjà dans le panier
      if (cartProductIds.has(id)) {
        return false;
      }
      // Garder les produits des catégories préférées
      const category = this.findCategoryOf(id);
      if (allCategories) {
        return true;
      }
      return category !== null && preferredCategories.has(category);
    });

    // 3. Limiter le nombre de résultats
    return recommendations.slice(0, this.MAX_RECOMMENDATIONS);
  }

  /** Retourne l'identifiant de catégorie d'un produit, ou null. */
  private findCategoryOf(productId: number): number | null {
    for (const [categoryId, ids] of Object.entries(categoryProductMap)) {
      if ((ids || []).map(Number).includes(productId)) {
        return Number(categoryId);
      }
    }
    return null;
  }
}
