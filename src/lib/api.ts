import type {
  PermissionCode,
  ProduitCode,
  StatutContrat,
  StatutDocument,
  TypeOperationFinanciere,
  TypePieceDocument,
} from '../types/bancassurance';

const AUTH_TOKEN_KEY = 'bancassurance.auth.token';

let inMemoryBearerToken: string | null =
  typeof window !== 'undefined' ? window.localStorage.getItem(AUTH_TOKEN_KEY) : null;

export function setAuthToken(token: string | null): void {
  inMemoryBearerToken = token;
  if (typeof window === 'undefined') return;
  if (token) {
    window.localStorage.setItem(AUTH_TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  }
}

export function getAuthToken(): string | null {
  return inMemoryBearerToken;
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryBearerToken) {
    headers.set('Authorization', `Bearer ${inMemoryBearerToken}`);
  }

  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Erreur HTTP ${response.status}`);
  }
  return data as T;
}

export function formatMoney(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(amount)} TND`;
}

export function formatDateFr(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeFr(dateStr: string): string {
  const normalized = dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T') + 'Z';
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export const PRODUIT_LABELS: Record<ProduitCode, string> = {
  ASSISTANCE_VOYAGE: 'Assistance de voyage',
  INCENDIE: 'Incendie',
  UNIVERSITY_INVESTI: 'UNIVERSITY INVESTI',
};

export const STATUT_CONTRAT_LABELS: Record<StatutContrat, { label: string; colorClass: string }> = {
  ACTIF: { label: 'Actif', colorClass: 'text-emerald-700' },
  EN_ATTENTE_PAIEMENT: { label: 'En attente de règlement', colorClass: 'text-amber-700' },
  ANNULE: { label: 'Annulé', colorClass: 'text-red-700' },
  ECHU: { label: 'Échu', colorClass: 'text-slate-600' },
};

export const STATUT_DOC_LABELS: Record<StatutDocument, { label: string; colorClass: string }> = {
  RECU: { label: 'Reçu (à vérifier)', colorClass: 'text-amber-700' },
  VALIDE: { label: 'Validé', colorClass: 'text-emerald-700' },
  REJETE: { label: 'Rejeté', colorClass: 'text-red-700' },
};

export const TYPE_PIECE_LABELS: Record<TypePieceDocument, string> = {
  CIN: 'Carte Nationale d’Identité (CIN)',
  PASSEPORT: 'Passeport',
  BULLETIN_ADHESION: 'Bulletin d’adhésion signé',
  TITRE_PROPRIETE: 'Titre de propriété / Bail',
  RIB: 'Relevé d’Identité Bancaire (RIB)',
  ATTESTATION_SCOLARITE: 'Attestation de scolarité',
};

export const TYPE_OPERATION_LABELS: Record<TypeOperationFinanciere, string> = {
  ENCAISSEMENT_TERME: 'Encaissement terme',
  VERSEMENT_LIBRE: 'Versement libre',
  REMBOURSEMENT_ANNULATION: 'Remboursement annulation',
};

export const PERMISSION_LABELS: Record<PermissionCode, string> = {
  DASHBOARD_VIEW: 'Tableau de bord',
  SOUSCRIPTION_CREATE: 'Souscription contrats',
  DOCUMENTS_UPLOAD: 'Envoi pièces scannées',
  DOCUMENTS_VALIDATE: 'Validation pièces',
  FINANCE_ENCAISSEMENT: 'Encaissement terme',
  FINANCE_VERSEMENT_LIBRE: 'Versement libre',
  FINANCE_ANNULATION: 'Annulation de contrat',
  CONSULTATION_CONTRATS: 'Recherche contrats',
  CONSULTATION_REGLEMENTS: 'Situation règlements',
  CONSULTATION_HISTORIQUE: 'Historique opérations',
  ADMIN_UTILISATEURS: 'Gestion utilisateurs',
  ADMIN_PROFILS: 'Gestion profils RBAC',
  ADMIN_AGENCES: 'Gestion agences',
  ADMIN_PARAMETRAGE: 'Paramétrage système',
  SCOPE_ALL_AGENCIES: 'Accès multi-agences',
};
