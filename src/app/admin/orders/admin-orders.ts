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
  protected readonly auth = inject(AuthService);
  protected readonly orderStore = inject(AdminOrdersService);
  protected readonly checkingSession = signal(true);
  protected readonly busy = signal(false);
  protected readonly loginError = signal('');
  protected readonly loadError = signal('');
  protected readonly searchTerm = signal('');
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
    return this.orderStore.orders().filter((order) =>
      !search ||
      order.id.toLocaleLowerCase().includes(search) ||
      order.customerName.toLocaleLowerCase().includes(search) ||
      order.customerEmail.toLocaleLowerCase().includes(search),
    );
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
