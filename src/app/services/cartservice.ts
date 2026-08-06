import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap } from 'rxjs/operators';


 export interface CartItems{
  id: number;
  quantite: number;
  status: string;
  total: number;
  produit: {
    id: number;
    nom: string;
    prix: number;
    imageUrl: string;
  };
}

export interface OrderItem {
  productId: number;
  quantity: number;
  price: number;
}

export interface OrderData {
  items: OrderItem[];
  total: number;
}
@Injectable({ providedIn: 'root' })
export class CartService {
  private apiUrl = 'http://localhost:8080/CartItem';
  private cartSubject = new BehaviorSubject<CartItems[]>([]);
  cart$ = this.cartSubject.asObservable();

  constructor(private http: HttpClient) {
    this.refresh();
  }

  // Charger les items initiaux depuis le backend
  refresh() {
    const url = `${this.apiUrl}?_=${new Date().getTime()}`;
    this.http.get<CartItems[]>(url).subscribe({
      next: items => this.cartSubject.next(items || []),
      error: err => console.error('Erreur refresh cart:', err)
    });
  }

  // cart.service.ts
createOrder(orderData: any): Observable<any> {
  console.log('📤 Envoi au backend :', orderData);
  return this.http.post('http://localhost:8080/order/create', orderData);
}

 addToCart(produitId: number, quantite: number = 1): Observable<CartItems> {
  console.log('📦 Produit ID :', produitId);
  console.log('📦 Quantité :', quantite);

  if (quantite <= 0) {
    throw new Error('La quantité doit être supérieure à 0');
  }

  const payload = {
    quantite,
    status: 'à vendre',
    total: 0,
    produitId,
    cartId: 1
  };

  console.log('📤 Payload envoyé :', JSON.stringify(payload, null, 2));

  return this.http.post<CartItems>(`${this.apiUrl}/create`, payload, {
    headers: new HttpHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
  }).pipe(
      tap((created: CartItems) => {
        console.log('✅ Réponse du backend :', created);
        this.refresh();
      })
    );
}

getCartItems(): Observable<CartItems[]> {
  console.log('🔗 Appel GET :', `${this.apiUrl}`);
  return this.http.get<CartItems[]>(`${this.apiUrl}`).pipe(
    tap(items => {
      console.log('📦 Items reçus du backend :', items);
      items.forEach(item => {
        console.log(`🔍 Item ${item.id}: produit =`, item.produit);
      });
    })
  );
}
  
updateQuantity(id: number, quantity: number): Observable<CartItems> {
  // Utiliser la clé attendue par le backend (quantite) et rafraîchir le cache
  return this.http.put<CartItems>(`${this.apiUrl}/update/${id}`, { quantite: quantity })
    .pipe(tap(() => this.refresh()));
}

removeFromCart(id: number): Observable<void> {
  const url = `${this.apiUrl}/delete/${id}?_=${new Date().getTime()}`;
  return this.http.delete<void>(url).pipe(tap(() => this.refresh()));
}

clearCart(): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/clear`).pipe(tap(() => this.refresh()));
  }
  
}