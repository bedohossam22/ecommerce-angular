import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { AuthService } from '../state/auth.service';
import { OrdersService } from '../state/orders.service';

@Component({
  selector: 'app-orders',
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './orders.html',
  styleUrl: './orders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Orders implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly orderStore = inject(OrdersService);
  protected readonly mode = signal<'login' | 'signup'>('login');
  protected readonly checkingSession = signal(true);
  protected readonly busy = signal(false);
  protected readonly pageError = signal('');
  protected readonly authError = signal('');
  protected readonly ordersError = signal('');

  ngOnInit(): void {
    void this.restore();
  }

  protected async submitAuth(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const values = new FormData(form);
    const email = String(values.get('email') ?? '');
    const password = String(values.get('password') ?? '');

    this.busy.set(true);
    this.authError.set('');
    this.ordersError.set('');
    try {
      if (this.mode() === 'signup') {
        await this.auth.signUp(String(values.get('name') ?? ''), email, password);
      } else {
        await this.auth.signIn(email, password);
      }
      form.reset();
    } catch (error) {
      this.authError.set(this.messageFor(error, 'We could not complete your request.'));
      this.busy.set(false);
      return;
    }

    try {
      await this.orderStore.load();
    } catch (error) {
      this.ordersError.set(this.messageFor(error, 'We could not load your orders. Please try again.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async refreshOrders(): Promise<void> {
    this.ordersError.set('');
    try {
      await this.orderStore.load();
    } catch (error) {
      this.ordersError.set(this.messageFor(error, 'We could not load your orders. Please try again.'));
    }
  }

  protected async signOut(): Promise<void> {
    this.busy.set(true);
    this.authError.set('');
    try {
      await this.auth.signOut();
      this.orderStore.clear();
    } catch (error) {
      this.authError.set(this.messageFor(error, 'We could not sign you out. Please try again.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected switchMode(mode: 'login' | 'signup'): void {
    this.mode.set(mode);
    this.authError.set('');
  }

  private async restore(): Promise<void> {
    this.pageError.set('');
    try {
      await this.auth.restoreSession();
      if (this.auth.user()) await this.orderStore.load();
    } catch (error) {
      if (this.auth.user()) {
        this.ordersError.set(this.messageFor(error, 'We could not load your orders. Please try again.'));
      } else {
        this.pageError.set(
          this.messageFor(error, 'The account service is unavailable. Please try again shortly.'),
        );
      }
    } finally {
      this.checkingSession.set(false);
    }
  }

  private messageFor(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const message = error.error?.message;
      if (typeof message === 'string') return message;
      if (error.status === 0) return 'Cannot reach the account service. Please try again.';
    }
    return fallback;
  }
}
