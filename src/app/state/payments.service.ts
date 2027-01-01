import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { OrderRequestItem } from '../Models/order';

interface CheckoutSession {
  url: string;
}

@Injectable({ providedIn: 'root' })
export class PaymentsService {
  private readonly http = inject(HttpClient);

  async createCheckoutSession(items: OrderRequestItem[]): Promise<string> {
    const session = await firstValueFrom(
      this.http.post<CheckoutSession>('/api/payments/checkout-session', { items }),
    );
    return session.url;
  }
}
