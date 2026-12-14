import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Home } from './home';
import { productCatalog } from '../data/product-catalog';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows only products with at least 50% off in the offers collection', async () => {
    fixture.componentRef.setInput('category', 'Offers');
    await fixture.whenStable();

    const expectedOffers = productCatalog.filter((product) => product.discountPercent >= 50);
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelectorAll('.product-card')).toHaveLength(expectedOffers.length);
    expect(compiled.querySelector('.collection-heading h2')?.textContent).toContain('Good things, better prices');
    expect(compiled.querySelector('.offer-product-badge')).toBeTruthy();
  });
});
