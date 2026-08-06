import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Order } from './order';

describe('Order', () => {
  let component: Order;
  let fixture: ComponentFixture<Order>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Order],
    }).compileComponents();

    fixture = TestBed.createComponent(Order);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should normalize order payloads from the API', () => {
    const normalized = component.normalizeOrdersResponse({ orders: [{ id: 1, total: 10 }] });

    expect(normalized.length).toBe(1);
    expect(normalized[0].id).toBe(1);
    expect(normalized[0].total).toBe(10);
  });

  it('should resolve an item name from available product fields', () => {
    const item = { produit: { nom: 'T-shirt' } };

    expect(component.getItemName(item)).toBe('T-shirt');
  });
});
