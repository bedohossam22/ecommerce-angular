import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminOrder } from '../Models/admin-order';
import { Order } from '../Models/order';

@Injectable({ providedIn: 'root' })
export class AdminOrdersService {
  private readonly http = inject(HttpClient);
  readonly orders = signal<AdminOrder[]>([]);
  readonly loading = signal(false);

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.orders.set(await firstValueFrom(this.http.get<AdminOrder[]>('/api/admin/orders')));
    } finally {
      this.loading.set(false);
    }
  }

  async updateStatus(id: string, status: Order['status']): Promise<AdminOrder> {
    const updated = await firstValueFrom(
      this.http.patch<AdminOrder>(`/api/admin/orders/${encodeURIComponent(id)}/status`, { status }),
    );
    this.orders.update((orders) => orders.map((order) => order.id === id ? updated : order));
    return updated;
  }

  clear(): void {
    this.orders.set([]);
  }
}
