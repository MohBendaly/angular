import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Product } from './product.service';

export interface Order {
  id: number;
  userId: number;
  date: string;
  status: string;
  total: number;
  items?: OrderItem[];
  orderItems?: OrderItem[];
  produits?: unknown[];
}

export interface OrderItem {
  id: number;
  produitId: number;
  quantite: number;
  prix: number;
  produit?: Product;
}

@Injectable({ providedIn: 'root' })
export class OrderService {
  private apiUrl = 'http://localhost:8080/order';

  constructor(private http: HttpClient) {}

  // ✅ Récupérer toutes les commandes
  getAllOrders(): Observable<Order[]> {
    return this.http.get<Order[]>(this.apiUrl);
  }

  // ✅ Récupérer une commande par son ID
  getOrderById(id: number): Observable<Order> {
    return this.http.get<Order>(`${this.apiUrl}/${id}`);
  }

  // ✅ Créer une commande
  createOrder(orderData: any): Observable<Order> {
    const httpOptions = {
      headers: new HttpHeaders({ 'Content-Type': 'application/json' })
    };
    return this.http.post<Order>(`${this.apiUrl}/create`, orderData, httpOptions);
  }

  // ✅ Mettre à jour une commande
  updateOrder(id: number, order: any): Observable<Order> {
    return this.http.put<Order>(`${this.apiUrl}/update/${id}`, order);
  }

  // ✅ Supprimer une commande
  deleteOrder(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/delete/${id}`);
  }
}