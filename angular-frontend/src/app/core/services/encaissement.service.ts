import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface EncaissementRequestDto {
  contratId: number;
  typeOperation: 'ENCAISSEMENT_TERME' | 'VERSEMENT_LIBRE';
  modePaiement: 'PRELEVEMENT_COMPTE' | 'ESPECES' | 'CHEQUE' | 'VIREMENT';
  montant: number;
  referenceBancaire: string;
  dateValeur?: string;
}

export interface EncaissementDto {
  id: number;
  numeroQuittance: string;
  contratId: number;
  typeOperation: string;
  modePaiement: string;
  montant: number;
  referenceBancaire: string;
  dateValeur: string;
  statut: string;
  agenceId: number;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class EncaissementService {
  constructor(private http: HttpClient) {}

  encaisser(payload: EncaissementRequestDto, idempotencyKey: string): Observable<EncaissementDto> {
    const headers = new HttpHeaders({ 'X-Idempotency-Key': idempotencyKey });
    return this.http.post<EncaissementDto>('/api/encaissements', payload, { headers });
  }

  lister(page = 0, size = 25, agenceId?: number): Observable<PageResponse<EncaissementDto>> {
    let params = new HttpParams().set('page', page).set('size', Math.min(size, 100));
    if (agenceId) params = params.set('agenceId', agenceId);
    return this.http.get<PageResponse<EncaissementDto>>('/api/encaissements', { params });
  }
}
