import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { OrderService } from '../../services/serviceorder';
import { ProductService, Product } from '../../services/product.service';
import { Header } from '../../components/header/header';
import { categoryLabels } from '../../data/category-map';

interface StatCard {
  label: string;
  value: number | string;
  icon: string;
  color: string;
  route: string;
}

interface StatusCount {
  status: string;
  label: string;
  count: number;
  color: string;
}

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, Header],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class Admin implements OnInit {

  loading = true;
  error = '';

  // --- Stats ---
  totalOrders    = 0;
  totalRevenue   = 0;
  totalProducts  = 0;
  pendingOrders  = 0;

  // --- Recent orders (last 5) ---
  recentOrders: any[] = [];

  // --- Products (price management) ---
  allProducts: Product[] = [];
  prixMin: number | null = null;
  prixMax: number | null = null;
  triPrix: 'aucun' | 'asc' | 'desc' = 'aucun';

  /** Products filtered by price range, then sorted */
  get filteredProducts(): Product[] {
    let list = this.allProducts;

    if (this.prixMin !== null && !Number.isNaN(this.prixMin)) {
      list = list.filter(p => Number(p.prix) >= (this.prixMin as number));
    }
    if (this.prixMax !== null && !Number.isNaN(this.prixMax)) {
      list = list.filter(p => Number(p.prix) <= (this.prixMax as number));
    }
    if (this.triPrix === 'asc') {
      list = [...list].sort((a, b) => Number(a.prix) - Number(b.prix));
    } else if (this.triPrix === 'desc') {
      list = [...list].sort((a, b) => Number(b.prix) - Number(a.prix));
    }
    return list;
  }

  get prixMoyen(): number {
    if (this.allProducts.length === 0) return 0;
    return this.allProducts.reduce((s, p) => s + (Number(p.prix) || 0), 0) / this.allProducts.length;
  }

  resetPriceFilter(): void {
    this.prixMin = null;
    this.prixMax = null;
    this.triPrix = 'aucun';
  }


  // --- Status breakdown ---
  statusCounts: StatusCount[] = [];

  // --- Categories ---
  readonly categories = Object.keys(categoryLabels).map(k => ({
    id: Number(k),
    label: categoryLabels[Number(k)]
  }));

  // Quick-access cards to existing pages
  readonly quickLinks = [
    { label: 'Produits',   icon: '🛍️',  route: '/produits/all', description: 'Consulter le catalogue' },
    { label: 'Commandes',  icon: '📦',  route: '/order',        description: 'Gérer les commandes'    },
    { label: 'Panier',     icon: '🛒',  route: '/cart',         description: 'Voir le panier'         },
    { label: 'Chat',       icon: '💬',  route: '/chat',         description: 'Support client'         },
  ];

  private readonly statusMeta: Record<string, { label: string; color: string }> = {
    EN_ATTENTE: { label: 'En attente',  color: '#ffc107' },
    EN_COURS:   { label: 'En cours',    color: '#e65100' },
    PAYEE:      { label: 'Payée',       color: '#2196f3' },
    LIVREE:     { label: 'Livrée',      color: '#4caf50' },
    ANNULEE:    { label: 'Annulée',     color: '#f44336' },
  };

  constructor(
    private orderService: OrderService,
    private productService: ProductService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadDashboard();
  }

  loadDashboard(): void {
    this.loading = true;
    this.error   = '';

    forkJoin({
      orders:   this.orderService.getAllOrders(),
      products: this.productService.getAllProducts(),
    }).subscribe({
      next: ({ orders, products }) => {
        const orderList: any[] = this.normalizeOrders(orders);
        const productList: Product[] = Array.isArray(products) ? products : [];
        this.allProducts = productList;

        // --- compute stats ---
        this.totalOrders   = orderList.length;
        this.totalProducts = productList.length;
        this.totalRevenue  = orderList.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
        this.pendingOrders = orderList.filter(o => o.status === 'EN_ATTENTE').length;

        // --- recent orders: sort by date desc, take 5 ---
        this.recentOrders = [...orderList]
          .sort((a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime())
          .slice(0, 5);

        // --- status breakdown ---
        const counts: Record<string, number> = {};
        orderList.forEach(o => {
          const s = o.status ?? 'INCONNU';
          counts[s] = (counts[s] ?? 0) + 1;
        });
        this.statusCounts = Object.entries(counts).map(([status, count]) => ({
          status,
          count,
          label: this.statusMeta[status]?.label ?? status,
          color: this.statusMeta[status]?.color ?? '#999',
        })).sort((a, b) => b.count - a.count);

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('❌ Erreur chargement dashboard :', err);
        this.error   = 'Erreur lors du chargement du tableau de bord.';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  /** Percentage of a status count relative to total orders */
  statusPercent(count: number): number {
    return this.totalOrders > 0 ? Math.round((count / this.totalOrders) * 100) : 0;
  }

  private normalizeOrders(payload: any): any[] {
    if (Array.isArray(payload))             return payload;
    if (Array.isArray(payload?.orders))     return payload.orders;
    if (Array.isArray(payload?.data))       return payload.data;
    if (payload?.id !== undefined)          return [payload];
    return [];
  }
}
