import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Order, User } from '../Models/order';
import { AuthService } from '../state/auth.service';
import { OrdersService } from '../state/orders.service';
import { Orders } from './orders';

describe('Orders', () => {
  it('retries a failed order-history request and displays the returned order', async () => {
    const orders = signal<Order[]>([]);
    const loading = signal(false);
    let attempts = 0;
    const orderStore = {
      orders,
      loading,
      clear: () => orders.set([]),
      async load(): Promise<void> {
        loading.set(true);
        try {
          attempts += 1;
          if (attempts === 2) throw new Error('Service unavailable.');
          if (attempts > 2) {
            orders.set([{
              id: 'abc12345-1234-1234-1234-123456789abc',
              status: 'placed',
              items: [{
                productId: 'product-1',
                brand: 'Atelier',
                title: 'Linen shirt',
                imageUrl: '/assets/linen-shirt.jpg',
                category: 'Men',
                department: 'Clothing',
                color: 'Natural',
                price: 48,
                quantity: 1,
              }],
              subtotal: 48,
              createdAt: '2026-12-24T12:00:00.000Z',
            }]);
          }
        } finally {
          loading.set(false);
        }
      },
    };
    const auth = {
      user: signal<User | null>({
        id: 'user-1',
        name: 'Ari',
        email: 'ari@example.com',
        isAdmin: false,
      }),
      restoreSession: async (): Promise<void> => {},
    };

    await TestBed.configureTestingModule({
      imports: [Orders],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: OrdersService, useValue: orderStore },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(Orders);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    const refresh = element.querySelector<HTMLButtonElement>('.refresh-orders');
    if (!refresh) throw new Error(`Refresh button was not rendered: ${element.textContent}`);
    refresh.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.querySelector('[role="alert"]')?.textContent)
      .toContain('We could not load your orders.');

    const retry = Array.from(element.querySelectorAll('button'))
      .find((button) => button.textContent?.trim() === 'Try again');
    if (!retry) throw new Error('Retry button was not rendered.');
    retry.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.textContent).toContain('ORDER ABC12345');
    expect(element.textContent).toContain('1 item');
    expect(element.textContent).toContain('$48.00');
  });
});
