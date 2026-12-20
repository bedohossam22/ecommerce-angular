import { TestBed } from '@angular/core/testing';
import { productCatalog } from '../data/product-catalog';
import { WishlistStore } from './wishlist.store';

describe('WishlistStore', () => {
  beforeEach(() => {
    localStorage.removeItem('atelier-wishlist');
    TestBed.configureTestingModule({ providers: [WishlistStore] });
  });

  it('restores saved products and ignores IDs outside the catalog', () => {
    const firstProduct = productCatalog[0];
    localStorage.setItem('atelier-wishlist', JSON.stringify([firstProduct.id, 'unknown-product']));

    const store = TestBed.inject(WishlistStore);

    expect(store.products()).toEqual([firstProduct]);
    expect(store.count()).toBe(1);
  });

  it('toggles products and persists removal', () => {
    const store = TestBed.inject(WishlistStore);
    const firstProduct = productCatalog[0];

    store.toggle(firstProduct.id);
    expect(store.isSaved(firstProduct.id)).toBe(true);
    expect(JSON.parse(localStorage.getItem('atelier-wishlist') ?? '[]')).toEqual([firstProduct.id]);

    store.toggle(firstProduct.id);
    expect(store.isSaved(firstProduct.id)).toBe(false);
    expect(store.count()).toBe(0);
  });
});
