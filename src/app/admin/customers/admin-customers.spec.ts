import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Customer } from '../../Models/customer';
import { User } from '../../Models/order';
import { AuthService } from '../../state/auth.service';
import { CustomersService } from '../../state/customers.service';
import { routes } from '../../app.routes';
import { AdminCustomers } from './admin-customers';

describe('AdminCustomers', () => {
  it('filters the customer list by name or email', async () => {
    const customers = signal<Customer[]>([
      {
        id: 'customer-1',
        name: 'Ari Parker',
        email: 'ari@example.com',
        joinedAt: '2026-10-03T12:00:00.000Z',
        orderCount: 2,
        totalSpent: 124,
        lastOrderAt: '2026-12-12T12:00:00.000Z',
      },
      {
        id: 'customer-2',
        name: 'Jordan Lee',
        email: 'jordan@example.com',
        joinedAt: '2026-11-10T12:00:00.000Z',
        orderCount: 0,
        totalSpent: 0,
        lastOrderAt: null,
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
    const customerStore = {
      customers,
      loading: signal(false),
      load: async (): Promise<void> => {},
      clear: (): void => customers.set([]),
    };

    await TestBed.configureTestingModule({
      imports: [AdminCustomers],
      providers: [
        provideRouter(routes),
        { provide: AuthService, useValue: auth },
        { provide: CustomersService, useValue: customerStore },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AdminCustomers);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Ari Parker');
    expect(element.textContent).toContain('Jordan Lee');

    const search = element.querySelector<HTMLInputElement>('[aria-label="Search customers by name or email"]');
    if (!search) throw new Error('Customer search was not rendered.');
    search.value = 'jordan@';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(element.textContent).toContain('Jordan Lee');
    expect(element.textContent).not.toContain('Ari Parker');
  });
});
