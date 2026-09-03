import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { OrderService, Order as OrderInterface } from '../../services/serviceorder';
import { ProductService } from '../../services/product.service'; 
import { forkJoin } from 'rxjs'; 
import { HttpClientModule, HttpErrorResponse } from '@angular/common/http';
import { finalize, timeout } from 'rxjs/operators';
import { HttpClient } from '@angular/common/http';
import { Header } from '../../components/header/header';
import { ImageService } from '../../services/image-service';
import { FormsModule } from '@angular/forms';
import { categoryProductMap, categoryLabels } from '../../data/category-map';
import { AuthService } from '../../services/auth.service';


@Component({
  selector: 'app-order',
  standalone: true,
  imports: [CommonModule, RouterModule, HttpClientModule, Header, FormsModule],
  templateUrl: './order.html',
  styleUrls: ['./order.css']
})
export class Order implements OnInit {
  order: any = null;
  orders: any[] = [];
  orderItems: any[] = [];
  loading = true;
  error = '';
  selectedStatus: string = '';
  filteredOrders: any[] = [];
  dateFrom: string = '';
  dateTo: string = '';
  selectedCategory: number | '' = '';

  // Build the category list once from the shared map so the template can iterate it
  readonly categories: { id: number; label: string }[] = Object.keys(categoryLabels).map(key => ({
    id: Number(key),
    label: categoryLabels[Number(key)]
  }));


  onStatusChange(): void {
    console.log('🔄 Statut changé :', this.selectedStatus);
    this.filterOrders();
  }

  onDateChange(): void {
    console.log('📅 Date filtre changé :', this.dateFrom, '->', this.dateTo);
    this.filterOrders();
  }

  clearDateFilter(): void {
    this.dateFrom = '';
    this.dateTo = '';
    const fromEl = document.getElementById('dateFrom') as HTMLInputElement | null;
    const toEl   = document.getElementById('dateTo')   as HTMLInputElement | null;
    if (fromEl) fromEl.value = '';
    if (toEl)   toEl.value   = '';
    this.filterOrders();
  }

  onCategoryChange(): void {
    console.log('🏷️ Catégorie changée :', this.selectedCategory);
    this.filterOrders();
  }

  clearCategoryFilter(): void {
    this.selectedCategory = '';
    this.filterOrders();
  }
  
  normalizeOrdersResponse(payload: unknown): any[] {
    if (Array.isArray(payload)) {
      return payload;
    }

    if (payload && typeof payload === 'object') {
      const record = payload as Record<string, unknown>;
      if (Array.isArray(record['orders'])) {
        return record['orders'] as any[];
      }
      if (Array.isArray(record['data'])) {
        return record['data'] as any[];
      }
      const isSingleOrder = record['id'] !== undefined && (record['date'] !== undefined || record['status'] !== undefined || record['total'] !== undefined);
      // Si l'objet ressemble à une commande unique, on le retourne dans un tableau sans chercher plus loin.
      // Cela évite d'extraire à tort le tableau d'articles (`items`) comme résultat principal.
      if (isSingleOrder) {
        return [record as any];
      }

      // Chercher dynamiquement une propriété tableau qui ressemble à une liste de commandes/éléments
      for (const key of Object.keys(record)) {
        const val = record[key] as any;
        if (Array.isArray(val) && val.length > 0) {
          const first = val[0];
          if (first && (first.produitId !== undefined || first.id !== undefined || first.quantite !== undefined)) {
            return val as any[];
          }
        }
      }
      if (record['order'] && typeof record['order'] === 'object') {
        return [record['order'] as any];
      }
      // Si le payload contient une propriété qui est un objet contenant des items, retourner cet objet
      for (const key of Object.keys(record)) {
        const val = record[key] as any;
        if (val && typeof val === 'object' && (Array.isArray(val.items) || Array.isArray(val['order Items']) || Array.isArray(val['orderItems']))) {
          const arr = Array.isArray(val.items) ? val.items : (Array.isArray(val['order Items']) ? val['order Items'] : val['orderItems']);
          return arr as any[];
        }
      }
    }

    return [];
  }

  getOrderItems(order: any): any[] {
    return order?.items || order?.orderItems || order?.produits || order?.order?.items || order?.order?.orderItems || [];
  }

  getOrderItemQuantity(items: any[]): number {
    return items.reduce((sum, item) => sum + (Number(item?.quantite) || 0), 0);
  }

  getOrderArticlesCount(order: any): number {
    return this.getOrderItemQuantity(this.getOrderItems(order));
  }

  getItemProductId(item: any): number | undefined {
    return item?.produitId || item?.productId || item?.produit?.id || item?.product?.id;
  }

  getItemName(item: any): string {
    return item?.produit?.nom || item?.product?.nom || item?.nom || 'Produit non disponible';
  }

  enrichOrderItemProduct(item: any, productMap: Map<number, any>): void {
    const productId = this.getItemProductId(item);
    if (productId !== undefined) {
      const product = productMap.get(Number(productId));
      if (product) {
        item.produit = product;
        if (!item.produitId) {
          item.produitId = product.id;
        }
      }
    }
  }

  constructor(
    private route: ActivatedRoute, 
    private orderService: OrderService,
    private productService: ProductService, 
    public imageService: ImageService,
    private cdr: ChangeDetectorRef,
    private http: HttpClient,
    public authService: AuthService
  ) {}

 ngOnInit() {
  console.log('🔄 ngOnInit appelé');
  const orderId = this.route.snapshot.paramMap.get('id');
  if (orderId) {
    this.loadOrder(orderId);
  } else {
    console.log('🔍 Appel de loadAllOrders depuis ngOnInit');
    this.loadAllOrders();
  }
}

  loadOrder(orderId: string) {
    this.loading = true;
    this.error = '';
    this.orderService.getOrderById(Number(orderId)).subscribe({
      next: (data: OrderInterface) => {
        console.log('📦 API getOrderById response:', data);

        // Normaliser la réponse si le backend utilise une structure différente
        const normalized = this.normalizeOrdersResponse(data);
        const orderData = normalized.length > 0 ? normalized[0] : (data as any);
        
        // Assurer que orderItems existe et contient les items
        const items = this.getOrderItems(orderData) as any[];
        console.log('📦 Items extraits:', items);
        
        if (items.length > 0) {
          // Extraire les IDs des produits
          const productIds = items
            .map((item: any) => this.getItemProductId(item))
            .filter((id: number | undefined): id is number => id !== undefined);
          
          console.log('🆔 IDs des produits à charger:', productIds);
          
          if (productIds.length > 0) {
            this.productService.getProductsByIds(productIds).subscribe({
              next: (products) => {
                console.log('✅ Produits chargés:', products);
                
                // Créer une map pour un accès rapide aux produits par leur ID
                const productMap = new Map(products.map(p => [p.id, p]));
                
                // Attribuer les détails du produit à chaque item de la commande
                items.forEach((item: any) => {
                  this.enrichOrderItemProduct(item, productMap);
                  console.log(`✅ Produit attribué à l'item:`, item.produit?.nom);
                });
                
                // Calculer la quantité totale d'articles à partir des items
                const quantity = this.getOrderItemQuantity(items);
                
                // Toujours utiliser 'orderItems' pour la cohérence
                this.order = { ...orderData, orderItems: items, quantite: quantity };
                this.loading = false;
                console.log('✅ Commande enrichie:', this.order);
                this.cdr.detectChanges();
              },
              error: (err) => {
                console.error('❌ Erreur chargement produits:', err);
                // En cas d'erreur, afficher la commande avec les items sans détails produits
                // ✅ CORRECTION: Assigner les items à la bonne propriété
                orderData.orderItems = items;
                this.order = orderData;
                this.loading = false;
                this.cdr.detectChanges();
              }
            });
          } else {
            // Pas de produits trouvés, afficher les items quand même
            const quantity = this.getOrderItemQuantity(items);
            this.order = { ...orderData, orderItems: items, quantite: quantity };
            this.loading = false;
            this.cdr.detectChanges();
          }
        } else {
          // Pas d'items, afficher une commande vide
          this.order = { ...orderData, orderItems: [] };
          this.loading = false;
          this.cdr.detectChanges();
        }
      },
      error: (err: HttpErrorResponse) => {
        console.error('❌ Erreur HTTP:', err);
        this.error = 'Erreur lors du chargement de la commande';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  loadAllOrders() {
    console.log('🔍 loadAllOrders appelé');
    this.loading = true;
    this.error = '';

    this.orderService.getAllOrders().subscribe({
      next: (orders: OrderInterface[] | any) => {
        console.log('📦 API getAllOrders response:', orders);
        const normalized = this.normalizeOrdersResponse(orders);
        const ordersList = Array.isArray(normalized) ? normalized : (Array.isArray(orders) ? orders : []);
        
        console.log('📦 Nombre de commandes:', ordersList.length);
        
        // Collecter tous les IDs de produits
        const allProductIds = new Set<number>();
        ordersList.forEach(order => {
          this.getOrderItems(order).forEach((item: any) => {
          const productId = this.getItemProductId(item);
          if (productId !== undefined) {
            allProductIds.add(productId);
            }
          });
        });
        
        console.log('🆔 Total IDs produits uniques:', allProductIds.size);

        if (allProductIds.size > 0) {
          // Charger tous les produits
          this.productService.getProductsByIds(Array.from(allProductIds)).subscribe({
            next: (products) => {
              console.log('✅ Produits chargés:', products.length);
              const productMap = new Map(products.map(p => [p.id, p]));
              
              // Enrichir chaque commande avec les détails des produits
              ordersList.forEach(order => {
                const orderItems = this.getOrderItems(order);
                orderItems.forEach((item: any) => {
                  this.enrichOrderItemProduct(item, productMap);
                });
                // Normaliser à 'orderItems' pour la cohérence
                order.orderItems = orderItems;
                if (order.quantite === undefined) {
                  order.quantite = this.getOrderItemQuantity(orderItems);
                }
              });
              
              this.orders = ordersList;
              this.filterOrders();
              this.loading = false;
              this.cdr.detectChanges();
            },
            error: (err) => {
              console.error('❌ Erreur chargement produits:', err);
              // Afficher les commandes même sans détails produits
              this.orders = ordersList;
              this.filterOrders();
              this.loading = false;
              this.cdr.detectChanges();
            }
          });
        } else {
          console.warn('⚠️ Aucun productId trouvé dans les commandes');
          this.orders = ordersList;
          this.filterOrders();
          this.loading = false;
          this.cdr.detectChanges();
        }
      },
      error: (err: HttpErrorResponse) => {
        console.error('❌ Erreur HTTP:', err);
        this.error = 'Erreur lors du chargement des commandes';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }
  deleteOrder(orderId: number): void {
    console.log(`🗑️ Tentative de suppression de la commande ${orderId}`);

    if (!confirm(`Voulez-vous vraiment supprimer la commande n°${orderId} ?`)) {
      return;
    }

    this.http.delete(`http://localhost:8080/order/delete/${orderId}`).subscribe({
      next: () => {
        console.log(`✅ Commande ${orderId} supprimée avec succès sur le serveur.`);
        // Mettre à jour le modèle de données local en supprimant la commande
        this.orders = this.orders.filter(o => o.id !== orderId);
        this.filterOrders(); // Rafraîchir la liste filtrée
        this.cdr.detectChanges(); // S'assurer que la vue est mise à jour
        alert(`Commande n°${orderId} supprimée avec succès.`);
      },
      error: (err: HttpErrorResponse) => {
        console.error(`❌ Erreur lors de la suppression de la commande ${orderId} :`, err);
        alert(`Une erreur est survenue lors de la suppression de la commande n°${orderId}.`);
      }
    });
  }

  filterOrders(): void {
    console.log('🔍 filterOrders appelé, status =', this.selectedStatus, 'dateFrom =', this.dateFrom, 'dateTo =', this.dateTo, 'category =', this.selectedCategory);

    // Parse filter dates once (inclusive range)
    const from = this.dateFrom ? new Date(this.dateFrom + 'T00:00:00') : null;
    const to   = this.dateTo   ? new Date(this.dateTo   + 'T23:59:59') : null;

    // Product IDs belonging to the selected category (empty set = no category filter)
    const categoryProductIds: Set<number> = this.selectedCategory !== ''
      ? new Set(categoryProductMap[this.selectedCategory as number] ?? [])
      : new Set();

    this.filteredOrders = this.orders.filter(order => {
      // --- status filter ---
      if (this.selectedStatus && order.status !== this.selectedStatus) {
        return false;
      }

      // --- date range filter ---
      if (from || to) {
        const orderDate = order.date ? new Date(order.date) : null;
        if (!orderDate || isNaN(orderDate.getTime())) return false;
        if (from && orderDate < from) return false;
        if (to   && orderDate > to)   return false;
      }

      // --- category / type de produit filter ---
      // Keep the order only if at least one of its items belongs to the selected category
      if (categoryProductIds.size > 0) {
        const items = this.getOrderItems(order);
        const hasMatch = items.some((item: any) => {
          const pid = this.getItemProductId(item);
          return pid !== undefined && categoryProductIds.has(pid);
        });
        if (!hasMatch) return false;
      }

      return true;
    });

    console.log('📦 Commandes filtrées :', this.filteredOrders.length);
  }

  onImageError(event: Event) {
    // Gère les erreurs de chargement d'image
    console.log('⚠️ Erreur de chargement d\'image');
    (event.target as HTMLImageElement).style.display = 'none';
  }

  updateStatus(orderId: number, newStatus: string): void {
    console.log(`🔄 Mise à jour de la commande ${orderId} vers ${newStatus}`);
    
    this.http.put(`http://localhost:8080/order/update/${orderId}`, { status: newStatus })
      .subscribe({
        next: (response) => {
          console.log('✅ Statut mis à jour :', response);
          alert(`Commande ${orderId} mise à jour : ${newStatus}`);
          this.loadAllOrders(); // Recharger la liste
        },
        error: (err) => {
          console.error('❌ Erreur :', err);
          alert('Erreur lors de la mise à jour du statut');
        }
      });
  }
createTestOrder(status: string): void {
  const testOrder = {
    userId: 1, // ID utilisateur factice
    total: 42.42,
    status: status, // Le statut que vous avez choisi
    items: [
      {
        produitId: 1, // ID de produit factice
        quantite: 1,
        prix: 42.42
      }
    ]
  };

  this.orderService.createOrder(testOrder).subscribe({
    next: (newOrder) => {
      console.log(`Commande de test créée avec le statut ${status}`, newOrder);
      alert(`Commande de test créée avec le statut ${status}`);
      this.loadAllOrders(); // Pour rafraîchir la liste
    },
    error: (err) => {
      console.error('Erreur lors de la création de la commande de test', err);
      alert('Une erreur est survenue lors de la création de la commande de test.');
    }
  });
}
 
  
  // Ordre des statuts pour la chronologie
  private statusOrder = ['EN_ATTENTE', 'EN_PREPARATION', 'EXPEDIEE', 'LIVREE'];

  /**
   * Détermine si une étape du suivi de livraison est complétée.
   * @param order La commande actuelle
   * @param status Le statut de l'étape à vérifier
   * @returns boolean
   */
  isStatusCompleted(order: any, status: string): boolean {
    if (!order || !order.status) return false;
    const currentIndex = this.statusOrder.indexOf(order.status);
    const statusIndex = this.statusOrder.indexOf(status);
    return statusIndex <= currentIndex;
  }
}
