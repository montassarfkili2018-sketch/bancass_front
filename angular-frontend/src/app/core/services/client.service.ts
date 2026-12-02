import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PageResponse } from './encaissement.service';

export interface ClientDto {
  id?: number;
  typePieceIdentite: 'CIN' | 'PASSEPORT' | 'RC';
  numeroPieceIdentite: string;
  nomComplet: string;
  telephone: string;
  email?: string;
  professionCode?: string;
  codePostal?: string;
  ville: string;
  agenceId?: number;
}

@Injectable({ providedIn: 'root' })
export class ClientService {
  constructor(private http: HttpClient) {}

  rechercher(q?: string, page = 0, size = 20): Observable<PageResponse<ClientDto>> {
    let params = new HttpParams().set('page', page).set('size', Math.min(size, 100));
    if (q) params = params.set('q', q);
    return this.http.get<PageResponse<ClientDto>>('/api/clients', { params });
  }

  creer(client: ClientDto): Observable<ClientDto> {
    return this.http.post<ClientDto>('/api/clients', client);
  }
}
