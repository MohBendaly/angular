import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';

import { Products } from './products';
import { CartService } from '../../services/cartservice';
import { OrderService } from '../../services/serviceorder';
import { ProductService } from '../../services/product.service';

describe('Products', () => {
  let component: Products;
  let fixture: ComponentFixture<Products>;
  let productService: jasmine.SpyObj<ProductService>;

  beforeEach(async () => {
    productService = jasmine.createSpyObj('ProductService', ['getAllProducts', 'getProductsByIds']);
    productService.getAllProducts.and.returnValue(of([]));
    productService.getProductsByIds.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [Products, RouterTestingModule],
      providers: [
        { provide: ProductService, useValue: productService },
        { provide: CartService, useValue: jasmine.createSpyObj('CartService', ['addToCart', 'getCartItems']) },
        { provide: OrderService, useValue: jasmine.createSpyObj('OrderService', ['createOrder']) },
        { provide: Router, useValue: jasmine.createSpyObj('Router', ['navigate']) },
        { provide: ActivatedRoute, useValue: { queryParams: of({}) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Products);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load products matching the selected category when categoryId is provided', () => {
    component.loadProducts({ categoryId: 2 });

    expect(productService.getProductsByIds).toHaveBeenCalledWith([5, 6]);
    expect(productService.getAllProducts).not.toHaveBeenCalled();
  });
});
