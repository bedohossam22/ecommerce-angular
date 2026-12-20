import { computed, Injectable, signal } from '@angular/core';
import { Product } from '../Models/product';
import { productCatalog } from '../data/product-catalog';

const STORAGE_KEY = 'atelier-wishlist';
const productIds = new Set(productCatalog.map((product) => product.id));

@Injectable({ providedIn: 'root' })
export class WishlistStore {
  private readonly savedIds = signal(this.readSavedIds());
  readonly products = computed(() =>
    productCatalog.filter((product) => this.savedIds().has(product.id)),
  );
  readonly count = computed(() => this.savedIds().size);

  isSaved(productId: string): boolean {
    return this.savedIds().has(productId);
  }

  toggle(productId: Product['id']): void {
    const next = new Set(this.savedIds());
    if (next.has(productId)) next.delete(productId);
    else next.add(productId);
    this.save(next);
  }

  remove(productId: Product['id']): void {
    const next = new Set(this.savedIds());
    next.delete(productId);
    this.save(next);
  }

  private save(ids: Set<string>): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
    }
    this.savedIds.set(ids);
  }

  private readSavedIds(): Set<string> {
    if (typeof localStorage === 'undefined') return new Set();
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      if (!Array.isArray(saved)) return new Set();
      return new Set(saved.filter((id): id is string => typeof id === 'string' && productIds.has(id)));
    } catch {
      return new Set();
    }
  }
}
