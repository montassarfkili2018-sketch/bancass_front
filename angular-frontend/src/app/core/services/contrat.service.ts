import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ContratDto {
  id?: number;
  numeroPolice?: string;
  produitCode: 'ASSISTANCE_VOYAGE' | 'INCENDIE' | 'UNIVERSITY_INVESTI';
  souscripteurNom: string;
  souscripteurCin: string;
  souscripteurTel: string;
  ribBancaire: string;
  dateEffet: string;
  dateEcheance: string;
  capitalAssure: number;
  primeNette: number;
  primeTtc?: number;
  montantEncaisse: number;
  statut?: string;
  agenceId?: number;
}

@Injectable({ providedIn: 'root' })
export class ContratService {
  constructor(private http: HttpClient) {}

  souscrire(contrat: ContratDto): Observable<ContratDto> {
    return this.http.post<ContratDto>('/api/contrats/souscription', contrat);
  }

  rechercher(filtres: { agenceId?: number; produitCode?: string; statut?: string; q?: string }): Observable<ContratDto[]> {
    let params = new HttpParams();
    if (filtres.agenceId) params = params.set('agenceId', filtres.agenceId);
    if (filtres.produitCode) params = params.set('produitCode', filtres.produitCode);
    if (filtres.statut) params = params.set('statut', filtres.statut);
    if (filtres.q) params = params.set('q', filtres.q);
    return this.http.get<ContratDto[]>('/api/contrats/recherche', { params });
  }
}
