import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Order, OrderRequestItem } from '../Models/order';

@Injectable({ providedIn: 'root' })
export class OrdersService {
  private readonly http = inject(HttpClient);
  readonly orders = signal<Order[]>([]);
  readonly loading = signal(false);

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.orders.set(await firstValueFrom(this.http.get<Order[]>('/api/orders')));
    } finally {
      this.loading.set(false);
    }
  }

  async place(items: OrderRequestItem[]): Promise<Order> {
    const order = await firstValueFrom(this.http.post<Order>('/api/orders', { items }));
    this.orders.update((current) => [order, ...current]);
    return order;
  }

  clear(): void {
    this.orders.set([]);
  }
}
