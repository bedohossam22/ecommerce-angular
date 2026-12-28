import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminOrder } from '../../Models/admin-order';
import { AuthService } from '../../state/auth.service';
import { AdminOrdersService } from '../../state/admin-orders.service';

type RevenueRange = '7d' | '30d' | '12m' | 'all';

interface RevenueBucket {
  key: string;
  label: string;
  fullLabel: string;
  revenue: number;
}

@Component({
  selector: 'app-admin-revenue',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, RouterLink],
  templateUrl: './admin-revenue.html',
  styleUrl: './admin-revenue.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminRevenue implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly orderStore = inject(AdminOrdersService);
  protected readonly checkingSession = signal(true);
  protected readonly busy = signal(false);
  protected readonly loginError = signal('');
  protected readonly loadError = signal('');
  protected readonly range = signal<RevenueRange>('all');

  protected readonly filteredOrders = computed(() => {
    const now = new Date();
    const start = this.rangeStart(now);
    return this.orderStore.orders().filter((order) => {
      const timestamp = new Date(order.createdAt).getTime();
      return Number.isFinite(timestamp) && timestamp <= now.getTime() &&
        (start === null || timestamp >= start.getTime());
    });
  });

  protected readonly totalRevenue = computed(() =>
    this.filteredOrders().reduce((total, order) => total + order.subtotal, 0),
  );

  protected readonly averageOrderValue = computed(() => {
    const orders = this.filteredOrders();
    return orders.length ? this.totalRevenue() / orders.length : 0;
  });

  protected readonly unitsSold = computed(() =>
    this.filteredOrders().reduce(
      (total, order) => total + order.items.reduce((count, item) => count + item.quantity, 0),
      0,
    ),
  );

  protected readonly chartBuckets = computed(() => {
    const orders = this.filteredOrders();
    const range = this.range();
    const buckets = this.createBuckets(orders, range);
    for (const order of orders) {
      const date = new Date(order.createdAt);
      const key = range === '7d' || range === '30d' ? this.dayKey(date) : this.monthKey(date);
      const bucket = buckets.find((candidate) => candidate.key === key);
      if (bucket) bucket.revenue += order.subtotal;
    }
    return buckets;
  });

  protected readonly chartMaximum = computed(() =>
    Math.max(...this.chartBuckets().map((bucket) => bucket.revenue), 0),
  );

  protected readonly topProducts = computed(() => {
    const products = new Map<string, { id: string; title: string; quantity: number; revenue: number }>();
    for (const order of this.filteredOrders()) {
      for (const item of order.items) {
        const product = products.get(item.productId) ?? {
          id: item.productId,
          title: item.title,
          quantity: 0,
          revenue: 0,
        };
        product.quantity += item.quantity;
        product.revenue += item.price * item.quantity;
        products.set(item.productId, product);
      }
    }
    return [...products.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  });

  protected readonly recentOrders = computed(() =>
    [...this.filteredOrders()]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8),
  );

  ngOnInit(): void {
    void this.restoreSession();
  }

  protected onRangeChange(event: Event): void {
    this.range.set((event.target as HTMLSelectElement).value as RevenueRange);
  }

  protected async refreshOrders(): Promise<void> {
    this.loadError.set('');
    await this.loadOrders();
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
        this.loadError.set(this.messageFor(error, 'We could not load revenue data.'));
      } else {
        this.loginError.set(this.messageFor(error, 'We could not sign you in.'));
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected async signOut(): Promise<void> {
    this.busy.set(true);
    this.loadError.set('');
    try {
      await this.auth.signOut();
      this.orderStore.clear();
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

  protected barHeight(revenue: number): number {
    const maximum = this.chartMaximum();
    return maximum ? (revenue / maximum) * 100 : 0;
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
      this.loadError.set(this.messageFor(error, 'We could not load revenue data.'));
    }
  }

  private rangeStart(now: Date): Date | null {
    const start = new Date(now);
    switch (this.range()) {
      case '7d':
        start.setDate(start.getDate() - 6);
        start.setHours(0, 0, 0, 0);
        return start;
      case '30d':
        start.setDate(start.getDate() - 29);
        start.setHours(0, 0, 0, 0);
        return start;
      case '12m':
        start.setDate(1);
        start.setMonth(start.getMonth() - 11);
        start.setHours(0, 0, 0, 0);
        return start;
      case 'all':
        return null;
    }
  }

  private createBuckets(orders: AdminOrder[], range: RevenueRange): RevenueBucket[] {
    const now = new Date();
    if (range === '7d' || range === '30d') {
      const days = range === '7d' ? 7 : 30;
      return Array.from({ length: days }, (_, index) => {
        const date = new Date(now);
        date.setDate(date.getDate() - (days - index - 1));
        date.setHours(0, 0, 0, 0);
        return {
          key: this.dayKey(date),
          label: range === '7d' || index % 5 === 0 ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '',
          fullLabel: date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }),
          revenue: 0,
        };
      });
    }

    if (range === '12m') {
      return Array.from({ length: 12 }, (_, index) => {
        const date = new Date(now.getFullYear(), now.getMonth() - 11 + index, 1);
        return {
          key: this.monthKey(date),
          label: date.toLocaleDateString(undefined, { month: 'short' }),
          fullLabel: date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
          revenue: 0,
        };
      });
    }

    const months = new Map<string, RevenueBucket>();
    for (const order of orders) {
      const date = new Date(order.createdAt);
      const key = this.monthKey(date);
      if (!months.has(key)) {
        const fullLabel = date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
        months.set(key, {
          key,
          label: date.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
          fullLabel,
          revenue: 0,
        });
      }
    }
    return [...months.values()].sort((a, b) => a.key.localeCompare(b.key));
  }

  private dayKey(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  private monthKey(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  private messageFor(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (typeof error.error?.message === 'string') return error.error.message;
      if (error.status === 0) return 'Cannot reach the account service. Please try again.';
    }
    return fallback;
  }
}
