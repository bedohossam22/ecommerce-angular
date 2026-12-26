import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CurrencyPipe } from '@angular/common';
import { Home } from './home/home';
import { Product } from './Models/product';
import { Orders } from './orders/orders';
import { AuthService } from './state/auth.service';
import { CartStore } from './state/cart.store';
import { OrdersService } from './state/orders.service';
import { WishlistStore } from './state/wishlist.store';
import { Wishlist } from './wishlist/wishlist';

@Component({
  selector: 'app-storefront',
  imports: [Home, Orders, Wishlist, CurrencyPipe],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Storefront {
  protected readonly cart = inject(CartStore);
  protected readonly auth = inject(AuthService);
  protected readonly wishlist = inject(WishlistStore);
  private readonly orderStore = inject(OrdersService);
  protected readonly searchTerm = signal('');
  protected readonly selectedCategory = signal('All');
  protected readonly cartOpen = signal(false);
  protected readonly checkoutBusy = signal(false);
  protected readonly toastMessage = signal('');

  protected openProfile(): void {
    document.getElementById('profile')?.scrollIntoView({ behavior: 'smooth' });
  }

  protected openWishlist(): void {
    document.getElementById('wishlist')?.scrollIntoView({ behavior: 'smooth' });
  }

  protected onSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  protected selectCategory(category: string): void {
    this.selectedCategory.set(category);
    document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
  }

  protected addToCart(product: Product): void {
    this.cart.add(product);
    this.toastMessage.set(`${product.brand} added to your bag`);
    window.setTimeout(() => this.toastMessage.set(''), 2600);
  }

  protected async checkout(): Promise<void> {
    if (!this.auth.user()) {
      this.cartOpen.set(false);
      this.toastMessage.set('Sign in or create an account to place your order.');
      this.openProfile();
      window.setTimeout(() => this.toastMessage.set(''), 3000);
      return;
    }

    this.checkoutBusy.set(true);
    try {
      const order = await this.orderStore.place(
        this.cart.items().map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
        })),
      );
      this.cart.clear();
      this.cartOpen.set(false);
      this.toastMessage.set(`Order ${order.id.slice(0, 8).toUpperCase()} placed successfully.`);
      document.getElementById('profile')?.scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      this.toastMessage.set(this.messageFor(error));
    } finally {
      this.checkoutBusy.set(false);
      window.setTimeout(() => this.toastMessage.set(''), 3500);
    }
  }

  private messageFor(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (typeof error.error?.message === 'string') return error.error.message;
      if (error.status === 0) return 'Cannot reach the order service. Please try again.';
    }
    return 'We could not place your order. Please try again.';
  }
}
