import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminOrder } from '../../Models/admin-order';
import { Order } from '../../Models/order';
import { AuthService } from '../../state/auth.service';
import { AdminOrdersService } from '../../state/admin-orders.service';

@Component({
  selector: 'app-admin-orders',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './admin-orders.html',
  styleUrl: './admin-orders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminOrders implements OnInit {
  protected readonly pageSize = 10;
  protected readonly auth = inject(AuthService);
  protected readonly orderStore = inject(AdminOrdersService);
  protected readonly checkingSession = signal(true);
  protected readonly busy = signal(false);
  protected readonly loginError = signal('');
  protected readonly loadError = signal('');
  protected readonly searchTerm = signal('');
  protected readonly statusFilter = signal<Order['status'] | 'all'>('all');
  protected readonly currentPage = signal(1);
  protected readonly selectedOrder = signal<AdminOrder | null>(null);
  protected readonly updatingOrderId = signal<string | null>(null);
  protected readonly statusOptions: Order['status'][] = [
    'placed',
    'confirmed',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
  ];

  protected readonly filteredOrders = computed(() => {
    const search = this.searchTerm().trim().toLocaleLowerCase();
    const status = this.statusFilter();
    return this.orderStore.orders().filter((order) => {
      const matchesStatus = status === 'all' || order.status === status;
      const matchesSearch =
        !search ||
        order.id.toLocaleLowerCase().includes(search) ||
        order.customerName.toLocaleLowerCase().includes(search) ||
        order.customerEmail.toLocaleLowerCase().includes(search);
      return matchesStatus && matchesSearch;
    });
  });

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredOrders().length / this.pageSize)),
  );

  protected readonly pageNumbers = computed(() =>
    Array.from({ length: this.totalPages() }, (_, index) => index + 1),
  );

  protected readonly paginatedOrders = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredOrders().slice(start, start + this.pageSize);
  });

  protected readonly totalRevenue = computed(() =>
    this.orderStore.orders().reduce((total, order) => total + order.subtotal, 0),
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
      if (this.auth.user()?.isAdmin) await this.loadOrders();
    } catch (error) {
      if (this.auth.user()?.isAdmin) {
        this.loadError.set(this.messageFor(error, 'We could not load your orders.'));
      } else {
        this.loginError.set(this.messageFor(error, 'We could not sign you in.'));
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected onSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
  }

  protected onStatusFilter(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value as Order['status'] | 'all');
    this.currentPage.set(1);
  }

  protected clearFilters(): void {
    this.searchTerm.set('');
    this.statusFilter.set('all');
    this.currentPage.set(1);
  }

  protected goToPage(page: number): void {
    this.currentPage.set(Math.min(Math.max(page, 1), this.totalPages()));
  }

  protected async refreshOrders(): Promise<void> {
    this.loadError.set('');
    await this.loadOrders();
  }

  protected async updateStatus(order: AdminOrder, event: Event): Promise<void> {
    const status = (event.target as HTMLSelectElement).value as Order['status'];
    if (status === order.status) return;

    this.updatingOrderId.set(order.id);
    this.loadError.set('');
    try {
      const updated = await this.orderStore.updateStatus(order.id, status);
      if (this.selectedOrder()?.id === order.id) this.selectedOrder.set(updated);
    } catch (error) {
      this.loadError.set(this.messageFor(error, 'We could not update the order status.'));
      (event.target as HTMLSelectElement).value = order.status;
    } finally {
      this.updatingOrderId.set(null);
    }
  }

  protected async signOut(): Promise<void> {
    this.busy.set(true);
    this.loadError.set('');
    try {
      await this.auth.signOut();
      this.orderStore.clear();
      this.selectedOrder.set(null);
    } catch (error) {
      this.loadError.set(this.messageFor(error, 'We could not sign you out.'));
    } finally {
      this.busy.set(false);
    }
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
      if (this.auth.user()?.isAdmin) await this.loadOrders();
    } catch (error) {
      this.loginError.set(this.messageFor(error, 'The account service is unavailable.'));
    } finally {
      this.checkingSession.set(false);
    }
  }

  private async loadOrders(): Promise<void> {
    this.currentPage.set(1);
    try {
      await this.orderStore.load();
    } catch (error) {
      this.loadError.set(this.messageFor(error, 'We could not load your orders.'));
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
