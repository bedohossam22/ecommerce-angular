import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    http.expectOne('/api/auth/me').flush(
      { message: 'Please sign in to continue.' },
      { status: 401, statusText: 'Unauthorized' },
    );
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the storefront shell', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    http.expectOne('/api/auth/me').flush(
      { message: 'Please sign in to continue.' },
      { status: 401, statusText: 'Unauthorized' },
    );
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.wordmark')?.textContent).toContain('atelier');
    expect(compiled.querySelector('app-home')).toBeTruthy();
    expect(compiled.querySelector('.site-footer')).toBeTruthy();
  });
});
