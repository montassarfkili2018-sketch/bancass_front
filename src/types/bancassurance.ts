export type ProduitCode = 'ASSISTANCE_VOYAGE' | 'INCENDIE' | 'UNIVERSITY_INVESTI';

export type StatutContrat = 'ACTIF' | 'EN_ATTENTE_PAIEMENT' | 'ANNULE' | 'ECHU';

export type TypeOperationFinanciere =
  | 'ENCAISSEMENT_TERME'
  | 'VERSEMENT_LIBRE'
  | 'REMBOURSEMENT_ANNULATION';

export type ModePaiement = 'PRELEVEMENT_COMPTE' | 'ESPECES' | 'CHEQUE' | 'VIREMENT';

export type TypePieceDocument =
  | 'CIN'
  | 'PASSEPORT'
  | 'BULLETIN_ADHESION'
  | 'TITRE_PROPRIETE'
  | 'RIB'
  | 'ATTESTATION_SCOLARITE';

export type StatutDocument = 'RECU' | 'VALIDE' | 'REJETE';

export type PermissionCode =
  | 'DASHBOARD_VIEW'
  | 'SOUSCRIPTION_CREATE'
  | 'DOCUMENTS_UPLOAD'
  | 'DOCUMENTS_VALIDATE'
  | 'FINANCE_ENCAISSEMENT'
  | 'FINANCE_VERSEMENT_LIBRE'
  | 'FINANCE_ANNULATION'
  | 'CONSULTATION_CONTRATS'
  | 'CONSULTATION_REGLEMENTS'
  | 'CONSULTATION_HISTORIQUE'
  | 'ADMIN_UTILISATEURS'
  | 'ADMIN_PROFILS'
  | 'ADMIN_AGENCES'
  | 'ADMIN_PARAMETRAGE'
  | 'SCOPE_ALL_AGENCIES';

export interface Societe {
  id: number;
  code: string;
  raisonSociale: string;
  typeEtablissement: 'BANQUE' | 'COMPAGNIE_ASSURANCE';
  actif: boolean;
}

export interface Agence {
  id: number;
  societeId: number;
  societeNom?: string;
  codeAgence: string;
  libelle: string;
  ville: string;
  adresse: string;
  telephone: string;
  actif: boolean;
}

export interface Profil {
  id: number;
  code: string;
  libelle: string;
  description: string;
  niveauAcces: number;
  permissions: PermissionCode[];
}

export interface Utilisateur {
  id: number;
  matricule: string;
  nomComplet: string;
  email: string;
  username: string;
  profilId: number;
  profilCode: string;
  profilLibelle: string;
  societeId: number;
  societeNom: string;
  agenceId: number;
  agenceCode: string;
  agenceLibelle: string;
  actif: boolean;
  permissions: PermissionCode[];
  createdAt: string;
}

export interface Produit {
  id: number;
  code: ProduitCode;
  libelle: string;
  categorie: string;
  tauxTaxe: number;
  fraisDossier: number;
  capitalMin: number;
  capitalMax: number;
  actif: boolean;
}

export interface ClientRecord {
  id: number;
  typePieceIdentite: 'CIN' | 'PASSEPORT' | 'RC';
  numeroPieceIdentite: string;
  nomComplet: string;
  telephone: string;
  email: string;
  professionCode: string;
  typeRueCode: string;
  adresseLigne: string;
  codePostal: string;
  ville: string;
  agenceId: number;
  agenceLibelle?: string;
  societeId: number;
  createdAt: string;
}

export interface RefProfession {
  code: string;
  libelle: string;
}

export interface RefTypeRue {
  code: string;
  libelle: string;
}

export interface RefLocalite {
  id: number;
  codePostal: string;
  ville: string;
  region: string;
}

export interface Contrat {
  id: number;
  numeroPolice: string;
  produitCode: ProduitCode;
  produitLibelle?: string;
  souscripteurNom: string;
  souscripteurCin: string;
  souscripteurTel: string;
  souscripteurEmail: string;
  ribBancaire: string;
  dateEffet: string;
  dateEcheance: string;
  capitalAssure: number;
  primeNette: number;
  taxes: number;
  fraisDossier: number;
  primeTtc: number;
  montantEncaisse: number;
  statut: StatutContrat;
  details: Record<string, string | number | boolean>;
  agenceId: number;
  agenceCode?: string;
  agenceLibelle?: string;
  societeId: number;
  societeNom?: string;
  creeParUserId: number;
  creeParNom?: string;
  motifAnnulation?: string | null;
  dateAnnulation?: string | null;
  createdAt: string;
}

export interface Encaissement {
  id: number;
  numeroQuittance: string;
  contratId: number;
  numeroPolice?: string;
  souscripteurNom?: string;
  produitCode?: ProduitCode;
  typeOperation: TypeOperationFinanciere;
  modePaiement: ModePaiement;
  montant: number;
  referenceBancaire: string;
  dateValeur: string;
  statut: 'VALIDE' | 'EN_ATTENTE' | 'ANNULE';
  agenceId: number;
  agenceLibelle?: string;
  operateurId: number;
  operateurNom?: string;
  createdAt: string;
}

export interface DocumentPiece {
  id: number;
  contratId: number;
  numeroPolice?: string;
  souscripteurNom?: string;
  typePiece: TypePieceDocument;
  nomFichier: string;
  mimeType: string;
  tailleOctets: number;
  statutValidation: StatutDocument;
  fichierDataUrl: string;
  commentaire: string;
  agenceId: number;
  agenceLibelle?: string;
  uploadParUserId: number;
  uploadParNom?: string;
  createdAt: string;
}

export interface HistoriqueOperation {
  id: number;
  horodatage: string;
  utilisateurId: number;
  utilisateurNom: string;
  profilCode: string;
  agenceId: number;
  agenceLibelle: string;
  module: string;
  action: string;
  entiteType: string;
  entiteRef: string;
  details: string;
}

export interface Parametre {
  cle: string;
  valeur: string;
  groupe: string;
  description: string;
  updatedAt: string;
}

export interface DashboardMetrics {
  totalContrats: number;
  contratsActifs: number;
  contratsAttente: number;
  contratsAnnules: number;
  primeTotaleTtc: number;
  totalEncaisse: number;
  resteAEncaisser: number;
  piecesEnAttente: number;
  repartitionProduits: Array<{
    produitCode: ProduitCode;
    libelle: string;
    count: number;
    montantTtc: number;
  }>;
  derniersContrats: Contrat[];
  dernieresOperations: HistoriqueOperation[];
}

export interface ArchitectureTreeNode {
  path: string;
  name: string;
  type: 'dir' | 'file';
  stack: 'spring-boot' | 'angular';
  children?: ArchitectureTreeNode[];
}
