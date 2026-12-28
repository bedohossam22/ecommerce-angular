import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminOrder } from '../../Models/admin-order';
import { User } from '../../Models/order';
import { AdminOrdersService } from '../../state/admin-orders.service';
import { AuthService } from '../../state/auth.service';
import { routes } from '../../app.routes';
import { AdminRevenue } from './admin-revenue';

describe('AdminRevenue', () => {
  it('summarizes revenue, units, and product sales from placed orders', async () => {
    const recentDate = new Date();
    recentDate.setDate(recentDate.getDate() - 2);
    const olderDate = new Date();
    olderDate.setDate(olderDate.getDate() - 45);
    const orders = signal<AdminOrder[]>([
      {
        id: 'order-12345678',
        status: 'placed',
        items: [{
          productId: 'product-1',
          brand: 'Atelier',
          title: 'Linen shirt',
          imageUrl: '/shirt.jpg',
          category: 'Men',
          department: 'Shirts',
          color: 'Ivory',
          price: 60,
          quantity: 2,
        }],
        subtotal: 120,
        createdAt: recentDate.toISOString(),
        customerName: 'Ari Parker',
        customerEmail: 'ari@example.com',
      },
      {
        id: 'order-87654321',
        status: 'placed',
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
        createdAt: olderDate.toISOString(),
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
      imports: [AdminRevenue],
      providers: [
        provideRouter(routes),
        { provide: AuthService, useValue: auth },
        { provide: AdminOrdersService, useValue: orderStore },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminRevenue);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Revenue');
    expect(element.querySelector('[aria-current="page"]')?.textContent).toContain('Revenue');
    expect(element.textContent).toContain('$180.00');
    expect(element.textContent).toContain('3 units sold');
    expect(element.textContent).toContain('Linen shirt');
    expect(element.textContent).toContain('Ari Parker');

    const period = element.querySelector<HTMLSelectElement>('[aria-label="Revenue period"]');
    if (!period) throw new Error('Revenue period filter was not rendered.');
    period.value = '7d';
    period.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(element.textContent).toContain('$120.00');
    expect(element.textContent).toContain('2 units sold');
    expect(element.textContent).not.toContain('Jordan Lee');
  });
});
