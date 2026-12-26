import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Customer } from '../Models/customer';

@Injectable({ providedIn: 'root' })
export class CustomersService {
  private readonly http = inject(HttpClient);
  readonly customers = signal<Customer[]>([]);
  readonly loading = signal(false);

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.customers.set(
        await firstValueFrom(this.http.get<Customer[]>('/api/admin/customers')),
      );
    } finally {
      this.loading.set(false);
    }
  }

  clear(): void {
    this.customers.set([]);
  }
}
