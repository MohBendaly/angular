import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CartItems, CartService } from '../../services/cartservice';
import { Router, RouterModule } from '@angular/router';
import { Header } from '../../components/header/header';
import { ProductService } from '../../services/product.service';
import { OrderService } from '../../services/serviceorder';
import { HttpErrorResponse } from '@angular/common/http';
import { ImageService } from '../../services/image-service';
import { finalize } from 'rxjs/operators';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../services/auth.service';

// Définir une interface locale qui étend CartItems pour inclure un état de chargement
interface CartItemWithLoading extends CartItems {
  loadingQuantity?: boolean; // Propriété optionnelle pour indiquer l'état de chargement de la mise à jour de quantité
  selected?: boolean; // Pour gérer la sélection de l'article
}
@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, Header, RouterModule, FormsModule],
  templateUrl: './cart.html',
  styleUrls: ['./cart.css'],
})
export class Cart implements OnInit {
  private router = inject(Router);
  isProcessing: boolean = false;
  cartItems: CartItemWithLoading[] = []; 
  total: number = 0;
  selectedStatus: string = 'EN_ATTENTE'; // Valeur par défaut pour le statut de la commande
  loading: boolean = true;
  errorMessage: string | null = null;
  isAllSelected: boolean = false;
 
  constructor(
    private cartService: CartService,
    private orderService: OrderService,
    private productService: ProductService,
    public imageService: ImageService,
    private cdr: ChangeDetectorRef,
    public authService: AuthService
  ) {}

  ngOnInit() {
    console.log('🔄 ngOnInit appelé');
    this.loadCart();
  }
   recalculateTotal(): void {
  this.total = this.cartItems.reduce((sum, item) => {
    const prix = item.produit?.prix || 0;
    const totalItem = item.total ?? (prix * item.quantite);
    return sum + totalItem;
  }, 0);
  console.log('✅ Total recalculé :', this.total);
}
loadCart() {
    console.log('🔍 loadCart appelé');
    this.loading = true;
    this.errorMessage = null; 

    this.cartService.getCartItems().subscribe({
      next: (items) => {
        console.log('📦 Items reçus :', items);

        if (!items || items.length === 0) {
          this.cartItems = [];
          this.total = 0;
          this.isAllSelected = false;
          this.loading = false;
          this.cdr.detectChanges();
          console.log('📦 Panier vide.');
          return;
        }

        const validCartItems = items.filter(item => item && item.produit && item.produit.id);
        if (validCartItems.length === 0) {
          this.cartItems = [];
          this.total = 0;
          this.isAllSelected = false;
          this.loading = false;
          this.cdr.detectChanges();
          console.warn('⚠️ Aucun produitId valide trouvé dans les articles du panier.');
          return;
        }

        const productIds = validCartItems
          .map(item => item.produit?.id)
          .filter((id): id is number => id !== undefined);

        if (productIds.length > 0) {
          this.productService.getProductsByIds(productIds).subscribe({
            next: (products) => {
              console.log('✅ Produits chargés:', products);
              const productMap = new Map(products.map(p => [p.id, p]));

              const enrichedItems = validCartItems.map((item: CartItems) => ({
                ...item,
                produit: productMap.get(item.produit?.id) as CartItems['produit'] | undefined,
                loadingQuantity: false,
                selected: false // Initialiser la sélection à false
              })).filter(item => !!item.produit) as CartItemWithLoading[];
              this.cartItems = enrichedItems;

              this.recalculateTotal();
              this.loading = false;
              this.updateSelectAllState();
              console.log('✅ loading =', this.loading);
              console.log('📦 cartItems.length =', this.cartItems.length);
              this.cdr.detectChanges();
            },
            error: (err) => {
              console.error('❌ Erreur lors du chargement des détails des produits :', err);
              this.handleError('Erreur lors du chargement des détails des produits.');
              this.loading = false;
              this.cdr.detectChanges();
            }
          });
        } else {
          this.cartItems = validCartItems.map(item => ({ ...item, loadingQuantity: false, selected: false })) as CartItemWithLoading[];
          this.recalculateTotal();
          this.updateSelectAllState();
          this.loading = false;
          this.cdr.detectChanges();
        }
      },
      error: (err) => {
        this.handleError('Erreur lors du chargement du panier.');
        this.cartItems = [];
        this.total = 0;
        this.isAllSelected = false;
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
}

 

  clearCart(): void {
    if (confirm('Voulez-vous vraiment vider votre panier ?')) {
      this.cartService.clearCart().subscribe({
        next: () => {
          this.cartItems = [];
          this.total = 0;
          this.isAllSelected = false;
          this.cdr.detectChanges(); // Forcer la mise à jour de la vue
          alert('Panier vidé avec succès');
        },
        error: (err) => {
          this.handleError('Erreur lors du vidage du panier.');
          this.cdr.detectChanges(); // Forcer la mise à jour de la vue même en cas d'erreur
        }
      });
    }  
  }

  // ✅ CORRECTION MAJEURE ICI
  checkout(status?: string): void {
    const orderStatus = status || this.selectedStatus || 'EN_ATTENTE';
    console.log('📦 Statut sélectionné :', orderStatus);
    console.log('📦 cartItems avant filtrage :', this.cartItems);
    console.log('📦 cartItems.length :', this.cartItems.length);
     if (this.cartItems.length === 0) {
      alert('Votre panier est vide');
      return;
    }

    if (this.isProcessing) return; // Empêche les soumissions multiples
    this.isProcessing = true; // Active le flag de traitement

   

    const validItems = this.cartItems.filter(item => 
      item && 
      item.produit && 
      item.produit.id !== null && 
      item.produit.id !== undefined &&
      item.quantite > 0
    );

     console.log('📦 validItems :', validItems);
    console.log('📦 validItems.length :', validItems.length);

    if (validItems.length === 0) {
      alert('Aucun article valide dans le panier');
      this.isProcessing = false; // Réinitialise le flag si aucun article valide
      return;
    }

    // 2. Calculer le total des articles valides
    const validTotal = validItems.reduce((sum, item) => {
      const price = item.produit?.prix || 0;
      return sum + (price * item.quantite); // Utiliser le prix du produit pour le calcul
    }, 0);

   
    const orderData = {
      userId: this.authService.getUserId() ?? 1,
      total: validTotal,
      status: orderStatus,
      items: validItems.map(item => ({
        produitId: item.produit.id,
        quantite: item.quantite,
        prix: item.produit.prix
      }))
    };

    console.log('📦 OrderData envoyé au serveur :', JSON.stringify(orderData, null, 2));

    this.orderService.createOrder(orderData).pipe(
      finalize(() => {
        this.isProcessing = false; 
        this.cdr.detectChanges(); 
      })
    ).subscribe({
      next: (order) => {
        console.log('✅ Commande créée :', order);
        
        // Vider le panier après la commande globale
        this.cartService.clearCart().subscribe({
          next: () => {
            this.cartItems = [];
            this.total = 0;
            this.cdr.detectChanges(); // Forcer la mise à jour de la vue après avoir vidé le panier
            this.router.navigate(['/order', order.id]);
          }, // Pas d'erreur ici, car la navigation est prioritaire
          error: (err) => {
            console.error('Erreur lors du vidage du panier après commande:', err);
            this.handleError('Erreur lors du vidage du panier après commande.');
            this.router.navigate(['/order', order.id]); // Naviguer même si le vidage échoue
            this.cdr.detectChanges();

          }
        });
        this.isProcessing = false; // Réinitialise le flag de traitement après succès
      },
      error: (err) => {
        console.error('❌ Erreur création commande:', err);
        alert('Erreur 500 : Problème lors de la création de la commande sur le serveur.');
        this.handleError('Erreur lors de la création de la commande.');
      }
    });
  }

  /**
   * Commande un seul article du panier.
   * @param item L'article spécifique à commander.
   * @param status Le statut de la commande (optionnel).
   */
  checkoutSingle(item: CartItemWithLoading, status?: string): void {
    const orderStatus = status || this.selectedStatus || 'EN_ATTENTE';
    console.log('📦 Statut sélectionné :', orderStatus);

    if (!item || !item.produit || item.produit.id === null || item.produit.id === undefined || item.quantite <= 0) {
      alert('Ce produit n\'est plus disponible ou est invalide.');
      return;
    }

    if (this.isProcessing) return;
    this.isProcessing = true;

    // On s'assure que le total est bien calculé
    const singleTotal = (item.produit.prix || 0) * item.quantite;

    const orderData = {
      userId: this.authService.getUserId() ?? 1, // ID de l'utilisateur connecté
      total: singleTotal,
      status: orderStatus,
      items: [{
        produitId: item.produit.id,
        quantite: item.quantite,
        prix: item.produit.prix
      }]
    };

    console.log('📦 OrderData envoyé au serveur (single) :', JSON.stringify(orderData, null, 2));

    this.orderService.createOrder(orderData).pipe(
      finalize(() => {
        this.isProcessing = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: (order) => {
        console.log('Commande créée pour un article :', order);
        this.removeItem(item.id); // On retire l'article du panier et on navigue vers la page de confirmation
        this.router.navigate(['/order', order.id]);
      },
      error: (err) => this.handleError('Erreur lors de la création de la commande pour un article.')
    });
  }

  /** Gère la logique de commande pour les articles sélectionnés. */
  checkoutSelected(): void {
    const selectedItems = this.cartItems.filter(item => item.selected);
    if (selectedItems.length === 0) {
      alert('Veuillez sélectionner des articles à commander.');
      return;
    }

    if (this.isProcessing) return;
    this.isProcessing = true;

    const validTotal = this.selectedTotal;

    const orderData = {
      userId: this.authService.getUserId() ?? 1, // ID de l'utilisateur connecté
      total: validTotal,
      status: this.selectedStatus,
      items: selectedItems.map(item => ({
        produitId: item.produit!.id,
        quantite: item.quantite,
        prix: item.produit!.prix
      }))
    };

    this.orderService.createOrder(orderData).pipe(
      finalize(() => {
        this.isProcessing = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: (order) => {
        console.log('✅ Commande pour la sélection créée :', order);
        forkJoin(selectedItems.map(item => this.cartService.removeFromCart(item.id))).subscribe({
          next: () => {
            const selectedIds = new Set(selectedItems.map(item => item.id));
            this.cartItems = this.cartItems.filter(item => !selectedIds.has(item.id));
            this.recalculateTotal();
            this.updateSelectAllState();
            this.cdr.detectChanges();
            this.router.navigate(['/order', order.id]);
          },
          error: (err) => {
            console.error('❌ Erreur lors de la suppression des articles commandés :', err);
            this.handleError('Erreur lors de la suppression des articles commandés du panier.');
          }
        });
      },
      error: (err) => {
        this.handleError('Erreur lors de la création de la commande pour la sélection.');
      }
    });
  }

  /** Retourne le nombre d'articles sélectionnés. */
  get selectedItemsCount(): number {
    return this.cartItems.filter(item => item.selected).length;
  }

  /** Calcule et retourne le total des articles sélectionnés. */
  get selectedTotal(): number {
    return this.cartItems
      .filter(item => item.selected)
      .reduce((sum, item) => {
        const prix = item.produit?.prix || 0;
        return sum + (prix * item.quantite);
      }, 0);
  }

  /** Gère la sélection/désélection de tous les articles. */
  toggleSelectAll(): void {
    this.isAllSelected = !this.isAllSelected;
    this.cartItems.forEach(item => item.selected = this.isAllSelected);
  }

  /** Met à jour l'état de la case "Tout sélectionner" si tous les articles sont cochés. */
  updateSelectAllState(): void {
    this.isAllSelected = this.cartItems.length > 0 && this.cartItems.every(item => item.selected);
  }

  updateQuantity(id: number, newQuantity: number): void {
    if (newQuantity < 1) return;

    const itemToUpdate = this.cartItems.find(item => item.id === id);
    if (itemToUpdate) {
      itemToUpdate.loadingQuantity = true; // Active l'indicateur de chargement pour cet article
      this.cdr.detectChanges(); // Force la mise à jour de la vue pour afficher l'indicateur

      this.cartService.updateQuantity(id, newQuantity).pipe(
        finalize(() => {
          itemToUpdate.loadingQuantity = false; // Désactive l'indicateur de chargement
          this.cdr.detectChanges(); // Force la mise à jour de la vue pour masquer l'indicateur
        })
      ).subscribe({
        next: () => this.loadCart(), // Recharge le panier pour obtenir les données mises à jour
        error: (err) => {
          this.handleError('Erreur lors de la mise à jour de la quantité.');
        }
      });
    }
  }

  removeItem(id: number) {
    const itemToRemove = this.cartItems.find(item => item.id === id);
    if (itemToRemove) {
      itemToRemove.loadingQuantity = true; // Active l'indicateur de chargement pour la suppression
      this.cdr.detectChanges();
    }

    this.cartService.removeFromCart(id).pipe(
      finalize(() => {
        if (itemToRemove) {
          itemToRemove.loadingQuantity = false; // Désactive l'indicateur de chargement
          this.cdr.detectChanges();
        }
      })
    ).subscribe({
      next: () => this.loadCart(), // Recharge le panier après suppression
      error: (err) => {
        this.handleError('Erreur lors de la suppression de l\'article.');
      }
    });
  }

  onImageError(event: Event) {
    const img = event.target as HTMLImageElement;
    // Utilise une image de remplacement encodée en Base64 pour éviter les erreurs 404.
    // C'est une petite image grise avec un point d'interrogation.
    img.src = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIiB2aWV3Qm94PSIwIDAgMTAwIDEwMCI+PHJlY3Qgd2lkdGg9IjEwMCIgaGVpZ2h0PSIxMDAiIGZpbGw9IiNlMGUwZTAiLz48dGV4dCB4PSI1MCUiIHk9IjUwJSIgZm9udC1zaXplPSI0MCIgZmlsbD0iI2EwYTBiMiIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPz88L3RleHQ+PC9zdmc+';
    console.warn('Image produit non disponible dans le panier, remplacement par une image par défaut.');
  }

  /**
   * Gère les erreurs HTTP et met à jour le message pour l'utilisateur.
   */
  private handleError(message: string): void {
    console.error(message);
    alert(message);
  }
}