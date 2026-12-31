import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminOrder } from '../../Models/admin-order';
import { User } from '../../Models/order';
import { AdminOrdersService } from '../../state/admin-orders.service';
import { AuthService } from '../../state/auth.service';
import { routes } from '../../app.routes';
import { AdminOrders } from './admin-orders';

describe('AdminOrders', () => {
  it('shows admin navigation and filters orders by customer', async () => {
    const orders = signal<AdminOrder[]>([
      {
        id: 'order-12345678',
        status: 'delivered',
        items: [{
          productId: 'product-1',
          brand: 'Atelier',
          title: 'Linen shirt',
          imageUrl: '/shirt.jpg',
          category: 'Men',
          department: 'Shirts',
          color: 'Ivory',
          price: 60,
          quantity: 1,
        }],
        subtotal: 60,
        createdAt: '2026-12-12T12:00:00.000Z',
        customerName: 'Ari Parker',
        customerEmail: 'ari@example.com',
      },
      {
        id: 'order-87654321',
        status: 'placed',
        items: [],
        subtotal: 40,
        createdAt: '2026-12-10T12:00:00.000Z',
        customerName: 'Jordan Lee',
        customerEmail: 'jordan@example.com',
      },
    ]);
    const auth = {
      user: signal<User | null>({
        id: 'admin-1',
        name: 'Store Admin',
        email: 'admin@example.com',
        isAdmin: true,
      }),
      restoreSession: async (): Promise<void> => {},
    };
    const orderStore = {
      orders,
      loading: signal(false),
      load: async (): Promise<void> => {},
      clear: (): void => orders.set([]),
    };

    await TestBed.configureTestingModule({
      imports: [AdminOrders],
      providers: [
        provideRouter(routes),
        { provide: AuthService, useValue: auth },
        { provide: AdminOrdersService, useValue: orderStore },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminOrders);
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Order history');
    expect(element.querySelector('[aria-current="page"]')?.textContent).toContain('Order history');
    expect(element.textContent).toContain('Ari Parker');
    expect(element.textContent).toContain('Jordan Lee');

    const search = element.querySelector<HTMLInputElement>('[aria-label="Search orders by customer or order ID"]');
    if (!search) throw new Error('Order search was not rendered.');
    search.value = 'jordan@';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(element.textContent).toContain('Jordan Lee');
    expect(element.textContent).not.toContain('Ari Parker');

    const statusFilter = element.querySelector<HTMLSelectElement>('[aria-label="Filter orders by status"]');
    if (!statusFilter) throw new Error('Order status filter was not rendered.');
    search.value = '';
    search.dispatchEvent(new Event('input'));
    statusFilter.value = 'delivered';
    statusFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(element.textContent).not.toContain('Jordan Lee');
    expect(element.textContent).toContain('Ari Parker');
  });
});
