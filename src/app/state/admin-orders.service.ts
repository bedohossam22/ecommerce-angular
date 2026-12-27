import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminOrder } from '../Models/admin-order';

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

  clear(): void {
    this.orders.set([]);
  }
}
