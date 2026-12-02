import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';

export interface UtilisateurSession {
  id: number;
  username: string;
  nomComplet: string;
  profilCode: string;
  agenceId: number;
  agenceLibelle: string;
  permissions: string[];
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private tokenInMemory: string | null = null;
  readonly currentUser = signal<UtilisateurSession | null>(null);

  constructor(private http: HttpClient) {}

  login(username: string, password: string) {
    return this.http.post<{ token: string; user: UtilisateurSession }>('/api/auth/login', { username, password }).pipe(
      tap((res) => {
        this.tokenInMemory = res.token;
        this.currentUser.set(res.user);
      })
    );
  }

  getToken(): string | null {
    return this.tokenInMemory;
  }

  isAuthenticated(): boolean {
    return this.tokenInMemory !== null && this.currentUser() !== null;
  }

  hasPermission(permission: string): boolean {
    return this.currentUser()?.permissions.includes(permission) ?? false;
  }

  logout(): void {
    this.tokenInMemory = null;
    this.currentUser.set(null);
  }
}
