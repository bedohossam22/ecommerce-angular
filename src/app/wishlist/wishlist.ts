import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Product } from '../Models/product';
import { WishlistStore } from '../state/wishlist.store';

@Component({
  selector: 'app-wishlist',
  imports: [CurrencyPipe],
  templateUrl: './wishlist.html',
  styleUrl: './wishlist.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Wishlist {
  protected readonly wishlist = inject(WishlistStore);
  readonly addProduct = output<Product>();
}
