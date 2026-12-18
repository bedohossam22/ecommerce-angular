import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { User } from '../Models/order';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  readonly user = signal<User | null>(null);

  async restoreSession(): Promise<void> {
    try {
      this.user.set(await firstValueFrom(this.http.get<User>('/api/auth/me')));
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.user.set(null);
        return;
      }
      throw error;
    }
  }

  async signUp(name: string, email: string, password: string): Promise<void> {
    this.user.set(
      await firstValueFrom(
        this.http.post<User>('/api/auth/signup', { name, email, password }),
      ),
    );
  }

  async signIn(email: string, password: string): Promise<void> {
    this.user.set(
      await firstValueFrom(this.http.post<User>('/api/auth/login', { email, password })),
    );
  }

  async signOut(): Promise<void> {
    await firstValueFrom(this.http.post<void>('/api/auth/logout', {}));
    this.user.set(null);
  }
}
