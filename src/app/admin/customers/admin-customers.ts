import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Customer } from '../../Models/customer';
import { AuthService } from '../../state/auth.service';
import { CustomersService } from '../../state/customers.service';

type CustomerFilter = 'all' | 'returning' | 'first-order' | 'no-orders';

@Component({
  selector: 'app-admin-customers',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './admin-customers.html',
  styleUrl: './admin-customers.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCustomers implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly customerStore = inject(CustomersService);
  protected readonly checkingSession = signal(true);
  protected readonly busy = signal(false);
  protected readonly loginError = signal('');
  protected readonly loadError = signal('');
  protected readonly searchTerm = signal('');
  protected readonly customerFilter = signal<CustomerFilter>('all');
  protected readonly selectedCustomer = signal<Customer | null>(null);

  protected readonly filteredCustomers = computed(() => {
    const search = this.searchTerm().trim().toLocaleLowerCase();
    const filter = this.customerFilter();
    return this.customerStore.customers().filter((customer) => {
      const matchesSearch =
        !search ||
        customer.name.toLocaleLowerCase().includes(search) ||
        customer.email.toLocaleLowerCase().includes(search);
      const matchesFilter =
        filter === 'all' ||
        (filter === 'returning' && customer.orderCount > 1) ||
        (filter === 'first-order' && customer.orderCount === 1) ||
        (filter === 'no-orders' && customer.orderCount === 0);
      return matchesSearch && matchesFilter;
    });
  });

  protected readonly totalRevenue = computed(() =>
    this.customerStore.customers().reduce((total, customer) => total + customer.totalSpent, 0),
  );
  protected readonly returningCustomerCount = computed(() =>
    this.customerStore.customers().filter((customer) => customer.orderCount > 1).length,
  );

  ngOnInit(): void {
    void this.restoreSession();
  }

  protected async signIn(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const formData = new FormData(event.currentTarget as HTMLFormElement);
    this.busy.set(true);
    this.loginError.set('');
    this.loadError.set('');
    try {
      await this.auth.signIn(
        String(formData.get('email') ?? ''),
        String(formData.get('password') ?? ''),
      );
      if (!this.auth.user()?.isAdmin) return;
      await this.loadCustomers();
    } catch (error) {
      if (this.auth.user()?.isAdmin) {
        this.loadError.set(this.messageFor(error, 'We could not load your customers.'));
      } else {
        this.loginError.set(this.messageFor(error, 'We could not sign you in.'));
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected async refreshCustomers(): Promise<void> {
    this.loadError.set('');
    await this.loadCustomers();
  }

  protected onSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  protected onFilter(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as CustomerFilter;
    this.customerFilter.set(value);
  }

  protected async signOut(): Promise<void> {
    this.busy.set(true);
    this.loadError.set('');
    try {
      await this.auth.signOut();
      this.customerStore.clear();
      this.selectedCustomer.set(null);
    } catch (error) {
      this.loadError.set(this.messageFor(error, 'We could not sign you out.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected exportCustomers(): void {
    const columns = ['Name', 'Email', 'Joined', 'Orders', 'Lifetime spend', 'Last order'];
    const rows = this.filteredCustomers().map((customer) => [
      customer.name,
      customer.email,
      customer.joinedAt,
      String(customer.orderCount),
      customer.totalSpent.toFixed(2),
      customer.lastOrderAt ?? '',
    ]);
    const csv = [columns, ...rows]
      .map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'atelier-customers.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  protected initials(name: string): string {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  private async restoreSession(): Promise<void> {
    try {
      await this.auth.restoreSession();
      if (this.auth.user()?.isAdmin) await this.loadCustomers();
    } catch (error) {
      this.loginError.set(this.messageFor(error, 'The account service is unavailable.'));
    } finally {
      this.checkingSession.set(false);
    }
  }

  private async loadCustomers(): Promise<void> {
    try {
      await this.customerStore.load();
    } catch (error) {
      this.loadError.set(this.messageFor(error, 'We could not load your customers.'));
    }
  }

  private messageFor(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (typeof error.error?.message === 'string') return error.error.message;
      if (error.status === 0) return 'Cannot reach the account service. Please try again.';
    }
    return fallback;
  }
}
