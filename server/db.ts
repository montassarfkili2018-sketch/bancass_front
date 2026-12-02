import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  Agence,
  ClientRecord,
  Contrat,
  DocumentPiece,
  Encaissement,
  HistoriqueOperation,
  Parametre,
  PermissionCode,
  Produit,
  Profil,
  RefLocalite,
  RefProfession,
  RefTypeRue,
  Societe,
  Utilisateur,
} from '../src/types/bancassurance.ts';
import { hashPassword } from './auth.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'bancassurance_v3.sqlite');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');

function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS societes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      raison_sociale TEXT NOT NULL,
      type_etablissement TEXT NOT NULL CHECK(type_etablissement IN ('BANQUE', 'COMPAGNIE_ASSURANCE')),
      actif INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS agences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      societe_id INTEGER NOT NULL REFERENCES societes(id),
      code_agence TEXT NOT NULL UNIQUE,
      libelle TEXT NOT NULL,
      ville TEXT NOT NULL,
      adresse TEXT NOT NULL,
      telephone TEXT NOT NULL,
      actif INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS profils (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      libelle TEXT NOT NULL,
      description TEXT NOT NULL,
      niveau_acces INTEGER NOT NULL,
      permissions_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS utilisateurs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      matricule TEXT NOT NULL UNIQUE,
      nom_complet TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      profil_id INTEGER NOT NULL REFERENCES profils(id),
      societe_id INTEGER NOT NULL REFERENCES societes(id),
      agence_id INTEGER NOT NULL REFERENCES agences(id),
      actif INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS produits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE CHECK(code IN ('ASSISTANCE_VOYAGE', 'INCENDIE', 'UNIVERSITY_INVESTI')),
      libelle TEXT NOT NULL,
      categorie TEXT NOT NULL,
      taux_taxe REAL NOT NULL,
      frais_dossier REAL NOT NULL,
      capital_min REAL NOT NULL,
      capital_max REAL NOT NULL,
      actif INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS contrats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero_police TEXT NOT NULL UNIQUE,
      produit_code TEXT NOT NULL REFERENCES produits(code),
      souscripteur_nom TEXT NOT NULL,
      souscripteur_cin TEXT NOT NULL,
      souscripteur_tel TEXT NOT NULL,
      souscripteur_email TEXT NOT NULL,
      rib_bancaire TEXT NOT NULL,
      date_effet TEXT NOT NULL,
      date_echeance TEXT NOT NULL,
      capital_assure REAL NOT NULL,
      prime_nette REAL NOT NULL,
      taxes REAL NOT NULL,
      frais_dossier REAL NOT NULL,
      prime_ttc REAL NOT NULL,
      montant_encaisse REAL NOT NULL DEFAULT 0,
      statut TEXT NOT NULL CHECK(statut IN ('ACTIF', 'EN_ATTENTE_PAIEMENT', 'ANNULE', 'ECHU')),
      details_json TEXT NOT NULL DEFAULT '{}',
      agence_id INTEGER NOT NULL REFERENCES agences(id),
      societe_id INTEGER NOT NULL REFERENCES societes(id),
      cree_par_user_id INTEGER NOT NULL REFERENCES utilisateurs(id),
      motif_annulation TEXT,
      date_annulation TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS encaissements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      numero_quittance TEXT NOT NULL UNIQUE,
      contrat_id INTEGER NOT NULL REFERENCES contrats(id),
      type_operation TEXT NOT NULL CHECK(type_operation IN ('ENCAISSEMENT_TERME', 'VERSEMENT_LIBRE', 'REMBOURSEMENT_ANNULATION')),
      mode_paiement TEXT NOT NULL CHECK(mode_paiement IN ('PRELEVEMENT_COMPTE', 'ESPECES', 'CHEQUE', 'VIREMENT')),
      montant REAL NOT NULL,
      reference_bancaire TEXT NOT NULL,
      date_valeur TEXT NOT NULL,
      statut TEXT NOT NULL CHECK(statut IN ('VALIDE', 'EN_ATTENTE', 'ANNULE')),
      agence_id INTEGER NOT NULL REFERENCES agences(id),
      operateur_id INTEGER NOT NULL REFERENCES utilisateurs(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contrat_id INTEGER NOT NULL REFERENCES contrats(id),
      type_piece TEXT NOT NULL CHECK(type_piece IN ('CIN', 'PASSEPORT', 'BULLETIN_ADHESION', 'TITRE_PROPRIETE', 'RIB', 'ATTESTATION_SCOLARITE')),
      nom_fichier TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      taille_octets INTEGER NOT NULL,
      statut_validation TEXT NOT NULL CHECK(statut_validation IN ('RECU', 'VALIDE', 'REJETE')),
      fichier_data_url TEXT NOT NULL,
      commentaire TEXT NOT NULL DEFAULT '',
      agence_id INTEGER NOT NULL REFERENCES agences(id),
      upload_par_user_id INTEGER NOT NULL REFERENCES utilisateurs(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS historique_operations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      horodatage TEXT NOT NULL DEFAULT (datetime('now')),
      utilisateur_id INTEGER NOT NULL,
      utilisateur_nom TEXT NOT NULL,
      profil_code TEXT NOT NULL,
      agence_id INTEGER NOT NULL,
      agence_libelle TEXT NOT NULL,
      module TEXT NOT NULL,
      action TEXT NOT NULL,
      entite_type TEXT NOT NULL,
      entite_ref TEXT NOT NULL,
      details TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS parametres (
      cle TEXT PRIMARY KEY,
      valeur TEXT NOT NULL,
      groupe TEXT NOT NULL,
      description TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ref_professions (
      code TEXT PRIMARY KEY,
      libelle TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ref_types_rue (
      code TEXT PRIMARY KEY,
      libelle TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ref_localites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code_postal TEXT NOT NULL,
      ville TEXT NOT NULL,
      region TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type_piece_identite TEXT NOT NULL CHECK(type_piece_identite IN ('CIN', 'PASSEPORT', 'RC')),
      numero_piece_identite TEXT NOT NULL UNIQUE,
      nom_complet TEXT NOT NULL,
      telephone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      profession_code TEXT NOT NULL DEFAULT '',
      type_rue_code TEXT NOT NULL DEFAULT '',
      adresse_ligne TEXT NOT NULL DEFAULT '',
      code_postal TEXT NOT NULL DEFAULT '',
      ville TEXT NOT NULL,
      agence_id INTEGER NOT NULL REFERENCES agences(id),
      societe_id INTEGER NOT NULL REFERENCES societes(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Migration idempotente pour idempotency_key sur encaissements (Lot 4)
  const encCols = db.prepare('PRAGMA table_info(encaissements)').all() as Array<{ name: string }>;
  if (!encCols.some((c) => c.name === 'idempotency_key')) {
    db.exec('ALTER TABLE encaissements ADD COLUMN idempotency_key TEXT;');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_enc_idempotency ON encaissements(idempotency_key) WHERE idempotency_key IS NOT NULL;');
  }

  db.prepare("UPDATE parametres SET valeur = 'TND' WHERE cle = 'DEVISE_DEFAUT' AND valeur = 'MAD'").run();
}

function seedReferenceData(): void {
  const societeCount = (db.prepare('SELECT COUNT(*) as c FROM societes').get() as { c: number }).c;
  if (societeCount > 0) return;

  const insertSociete = db.prepare(
    'INSERT INTO societes (code, raison_sociale, type_etablissement, actif) VALUES (?, ?, ?, 1)'
  );
  insertSociete.run('BAP-01', 'Banque Atlantique & Prévoyance', 'BANQUE');
  insertSociete.run('CCN-02', 'Crédit Commercial National', 'BANQUE');
  insertSociete.run('ASS-01', 'Compagnie Générale de Bancassurance', 'COMPAGNIE_ASSURANCE');

  const insertAgence = db.prepare(
    'INSERT INTO agences (societe_id, code_agence, libelle, ville, adresse, telephone, actif) VALUES (?, ?, ?, ?, ?, ?, 1)'
  );
  insertAgence.run(1, 'AG-101', 'Siège Central — Direction Bancassurance', 'Casablanca', '24 Boulevard Hassan II', '+212 522 48 10 00');
  insertAgence.run(1, 'AG-102', 'Agence Anfa Liberté', 'Casablanca', '112 Rue d’Anfa', '+212 522 39 44 12');
  insertAgence.run(1, 'AG-103', 'Agence Rabat Agdal', 'Rabat', '45 Avenue Fal Ould Oumeir', '+212 537 68 22 90');
  insertAgence.run(2, 'AG-201', 'Agence Marrakech Guéliz', 'Marrakech', '18 Avenue Mohammed V', '+212 524 43 71 15');

  const insertProfil = db.prepare(
    'INSERT INTO profils (code, libelle, description, niveau_acces, permissions_json) VALUES (?, ?, ?, ?, ?)'
  );

  const adminPerms: PermissionCode[] = [
    'DASHBOARD_VIEW',
    'SOUSCRIPTION_CREATE',
    'DOCUMENTS_UPLOAD',
    'DOCUMENTS_VALIDATE',
    'FINANCE_ENCAISSEMENT',
    'FINANCE_VERSEMENT_LIBRE',
    'FINANCE_ANNULATION',
    'CONSULTATION_CONTRATS',
    'CONSULTATION_REGLEMENTS',
    'CONSULTATION_HISTORIQUE',
    'ADMIN_UTILISATEURS',
    'ADMIN_PROFILS',
    'ADMIN_AGENCES',
    'ADMIN_PARAMETRAGE',
    'SCOPE_ALL_AGENCIES',
  ];
  const chefAgencePerms: PermissionCode[] = [
    'DASHBOARD_VIEW',
    'SOUSCRIPTION_CREATE',
    'DOCUMENTS_UPLOAD',
    'DOCUMENTS_VALIDATE',
    'FINANCE_ENCAISSEMENT',
    'FINANCE_VERSEMENT_LIBRE',
    'FINANCE_ANNULATION',
    'CONSULTATION_CONTRATS',
    'CONSULTATION_REGLEMENTS',
    'CONSULTATION_HISTORIQUE',
    'ADMIN_UTILISATEURS',
  ];
  const chargeClientelePerms: PermissionCode[] = [
    'DASHBOARD_VIEW',
    'SOUSCRIPTION_CREATE',
    'DOCUMENTS_UPLOAD',
    'FINANCE_ENCAISSEMENT',
    'FINANCE_VERSEMENT_LIBRE',
    'CONSULTATION_CONTRATS',
    'CONSULTATION_REGLEMENTS',
  ];
  const controleurPerms: PermissionCode[] = [
    'DASHBOARD_VIEW',
    'DOCUMENTS_VALIDATE',
    'FINANCE_ENCAISSEMENT',
    'CONSULTATION_CONTRATS',
    'CONSULTATION_REGLEMENTS',
    'CONSULTATION_HISTORIQUE',
    'SCOPE_ALL_AGENCIES',
  ];

  insertProfil.run('ADMIN_SIEGE', 'Administrateur Siège', 'Accès intégral multi-agences, paramétrage et administration RBAC.', 100, JSON.stringify(adminPerms));
  insertProfil.run('CHEF_AGENCE', 'Chef d’Agence', 'Supervision complète d’une agence bancaire incluant annulations et validation documentaire.', 70, JSON.stringify(chefAgencePerms));
  insertProfil.run('CHARGE_CLIENTELE', 'Chargé de Clientèle', 'Souscription des contrats, encaissements et numérisation des pièces sur son agence.', 40, JSON.stringify(chargeClientelePerms));
  insertProfil.run('CONTROLEUR_FINANCIER', 'Contrôleur Financier', 'Contrôle multi-agences des règlements, validations documentaires et piste d’audit.', 60, JSON.stringify(controleurPerms));

  const insertProduit = db.prepare(
    'INSERT INTO produits (code, libelle, categorie, taux_taxe, frais_dossier, capital_min, capital_max, actif) VALUES (?, ?, ?, ?, ?, ?, ?, 1)'
  );
  insertProduit.run('ASSISTANCE_VOYAGE', 'Assistance de voyage', 'Prévoyance & Mobilité', 0.14, 50, 50000, 500000);
  insertProduit.run('INCENDIE', 'Incendie & Multirisque', 'Dommages aux Biens', 0.14, 120, 100000, 10000000);
  insertProduit.run('UNIVERSITY_INVESTI', 'UNIVERSITY INVESTI', 'Épargne & Études', 0.05, 80, 20000, 2000000);

  const insertParam = db.prepare(
    'INSERT INTO parametres (cle, valeur, groupe, description) VALUES (?, ?, ?, ?)'
  );
  insertParam.run('APP_VERSION', '3.9.4', 'SYSTEME', 'Version applicative affichée dans le portail Bancassurance V3');
  insertParam.run('DEVISE_DEFAUT', 'TND', 'FINANCE', 'Devise comptable des primes et encaissements (Dinar tunisien)');
  insertParam.run('DELAI_ANNULATION_JOURS', '30', 'CONTRATS', 'Délai maximal (jours) autorisé pour annulation sans dérogation siège');
  insertParam.run('TAUX_TVA_ASSURANCE', '14.0', 'FINANCE', 'Taux de taxe réglementaire appliqué aux produits dommages/assistance');
  insertParam.run('TAUX_VERSEMENT_LIBRE_MIN', '500', 'FINANCE', 'Montant minimum d’un versement libre sur contrat épargne UNIVERSITY INVESTI');

  seedLot6Referentiels();
}

function seedLot6Referentiels(): void {
  const profCount = (db.prepare('SELECT COUNT(*) AS c FROM ref_professions').get() as { c: number }).c;
  if (profCount === 0) {
    const insProf = db.prepare('INSERT INTO ref_professions (code, libelle) VALUES (?, ?)');
    insProf.run('CADRE_SUP', 'Cadre supérieur / Dirigeant');
    insProf.run('FONCTIONNAIRE', 'Fonctionnaire / Secteur public');
    insProf.run('PROF_LIB', 'Profession libérale (Médecin, Avocat, Architecte)');
    insProf.run('COMMERCANT', 'Commerçant / Gérant de société');
    insProf.run('ENSEIGNANT', 'Enseignant / Chercheur');
    insProf.run('RETRAITE', 'Retraité');
  }

  const rueCount = (db.prepare('SELECT COUNT(*) AS c FROM ref_types_rue').get() as { c: number }).c;
  if (rueCount === 0) {
    const insRue = db.prepare('INSERT INTO ref_types_rue (code, libelle) VALUES (?, ?)');
    insRue.run('AV', 'Avenue');
    insRue.run('BD', 'Boulevard');
    insRue.run('RUE', 'Rue');
    insRue.run('IMP', 'Impasse');
    insRue.run('LOT', 'Lotissement');
  }

  const locCount = (db.prepare('SELECT COUNT(*) AS c FROM ref_localites').get() as { c: number }).c;
  if (locCount === 0) {
    const insLoc = db.prepare('INSERT INTO ref_localites (code_postal, ville, region) VALUES (?, ?, ?)');
    insLoc.run('20000', 'Casablanca', 'Casablanca-Settat');
    insLoc.run('20100', 'Casablanca Anfa', 'Casablanca-Settat');
    insLoc.run('10090', 'Rabat Agdal', 'Rabat-Salé-Kénitra');
    insLoc.run('40000', 'Marrakech Guéliz', 'Marrakech-Safi');
    insLoc.run('90000', 'Tanger Centre', 'Tanger-Tétouan-Al Hoceïma');
  }

  const clientCount = (db.prepare('SELECT COUNT(*) AS c FROM clients').get() as { c: number }).c;
  if (clientCount === 0) {
    const insClient = db.prepare(
      `INSERT INTO clients (type_piece_identite, numero_piece_identite, nom_complet, telephone, email, profession_code, type_rue_code, adresse_ligne, code_postal, ville, agence_id, societe_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insClient.run('CIN', 'BE842910', 'Youssef Alami', '+212 661 24 89 10', 'y.alami@courrier.ma', 'CADRE_SUP', 'BD', '14 Boulevard d’Anfa', '20100', 'Casablanca', 2, 1);
    insClient.run('RC', 'RC441209', 'Société Atlas Logistique SARL', '+212 522 88 12 40', 'contact@atlas-logistique.ma', 'COMMERCANT', 'LOT', 'Zone Industrielle Ain Sebaa Lot 14', '20250', 'Casablanca', 2, 1);
    insClient.run('CIN', 'A512904', 'Khadija Chraibi', '+212 663 15 47 82', 'k.chraibi@exemple.ma', 'PROF_LIB', 'AV', '42 Avenue Fal Ould Oumeir', '10090', 'Rabat', 3, 1);
    insClient.run('CIN', 'EE390112', 'Omar Benjelloun', '+212 670 91 20 33', 'o.benjelloun@exemple.ma', 'ENSEIGNANT', 'AV', '11 Avenue Mohammed V', '40000', 'Marrakech', 4, 2);
  }
}

export function isAdminBootstrapped(): boolean {
  const row = db
    .prepare(
      `SELECT u.id FROM utilisateurs u
       JOIN profils p ON p.id = u.profil_id
       WHERE p.code = 'ADMIN_SIEGE' AND u.password_hash != '' AND u.actif = 1
       LIMIT 1`
    )
    .get() as { id: number } | undefined;
  return Boolean(row);
}

export function bootstrapAdminAccount(
  nomComplet: string,
  email: string,
  username: string,
  password: string,
  seedSampleAgencyOperators: boolean,
  operatorSamplePassword?: string
): Utilisateur {
  if (isAdminBootstrapped()) {
    throw new Error('Le compte Administrateur Siège est déjà initialisé.');
  }

  const adminProfil = db.prepare("SELECT id FROM profils WHERE code = 'ADMIN_SIEGE'").get() as { id: number };
  const chefProfil = db.prepare("SELECT id FROM profils WHERE code = 'CHEF_AGENCE'").get() as { id: number };
  const chargeProfil = db.prepare("SELECT id FROM profils WHERE code = 'CHARGE_CLIENTELE'").get() as { id: number };
  const ctrlProfil = db.prepare("SELECT id FROM profils WHERE code = 'CONTROLEUR_FINANCIER'").get() as { id: number };

  const adminHash = hashPassword(password);
  const insertUser = db.prepare(
    `INSERT INTO utilisateurs (matricule, nom_complet, email, username, password_hash, profil_id, societe_id, agence_id, actif)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );

  const info = insertUser.run('MAT-0001', nomComplet, email, username, adminHash, adminProfil.id, 1, 1);
  const adminId = Number(info.lastInsertRowid);

  if (seedSampleAgencyOperators && operatorSamplePassword && operatorSamplePassword.length >= 6) {
    const opHash = hashPassword(operatorSamplePassword);
    insertUser.run('MAT-1021', 'Nadia Bennani', 'n.bennani@bap-banque.ma', 'chef.anfa', opHash, chefProfil.id, 1, 2);
    insertUser.run('MAT-1034', 'Karim El Idrissi', 'k.idrissi@bap-banque.ma', 'charge.rabat', opHash, chargeProfil.id, 1, 3);
    insertUser.run('MAT-2009', 'Salma Tazi', 's.tazi@ccn-banque.ma', 'controleur.siege', opHash, ctrlProfil.id, 2, 4);
  }

  seedSampleContractsAndLedger(adminId);

  logOperation({
    utilisateurId: adminId,
    utilisateurNom: nomComplet,
    profilCode: 'ADMIN_SIEGE',
    agenceId: 1,
    agenceLibelle: 'Siège Central — Direction Bancassurance',
    module: 'Authentification',
    action: 'INITIALISATION_ADMIN',
    entiteType: 'UTILISATEUR',
    entiteRef: username,
    details: 'Initialisation du compte Administrateur Siège et chargement du référentiel initial.',
  });

  const created = getUserById(adminId);
  if (!created) throw new Error('Erreur lors de la création du compte administrateur.');
  return created;
}

function seedSampleContractsAndLedger(adminId: number): void {
  const count = (db.prepare('SELECT COUNT(*) as c FROM contrats').get() as { c: number }).c;
  if (count > 0) return;

  const insertContrat = db.prepare(`
    INSERT INTO contrats (
      numero_police, produit_code, souscripteur_nom, souscripteur_cin, souscripteur_tel,
      souscripteur_email, rib_bancaire, date_effet, date_echeance, capital_assure,
      prime_nette, taxes, frais_dossier, prime_ttc, montant_encaisse, statut,
      details_json, agence_id, societe_id, cree_par_user_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const c1 = insertContrat.run(
    'POL-VOY-2026-0001',
    'ASSISTANCE_VOYAGE',
    'Youssef Alami',
    'BE842910',
    '+212 661 24 89 10',
    'y.alami@courrier.ma',
    '011780000012345678901234',
    '2026-11-15',
    '2027-11-14',
    300000,
    850,
    119,
    50,
    1019,
    1019,
    'ACTIF',
    JSON.stringify({ zoneCouverture: 'Espace Schengen & Monde', dureeJours: 90, passeport: 'P8841209', formule: 'Confort Plus' }),
    2,
    1,
    adminId
  );

  const c2 = insertContrat.run(
    'POL-INC-2026-0002',
    'INCENDIE',
    'Société Atlas Logistique SARL',
    'RC441209',
    '+212 522 88 12 40',
    'contact@atlas-logistique.ma',
    '011780000099887766554433',
    '2026-10-01',
    '2027-09-30',
    2500000,
    4200,
    588,
    120,
    4908,
    2500,
    'EN_ATTENTE_PAIEMENT',
    JSON.stringify({ adresseRisque: 'Zone Industrielle Ain Sebaa Lot 14', natureBien: 'Entrepôt commercial', superficieM2: 1200, classeProtection: 'Système RIA + Détection' }),
    2,
    1,
    adminId
  );

  const c3 = insertContrat.run(
    'POL-UNI-2026-0003',
    'UNIVERSITY_INVESTI',
    'Khadija Chraibi',
    'A512904',
    '+212 663 15 47 82',
    'k.chraibi@exemple.ma',
    '011810000045678912345678',
    '2026-09-01',
    '2034-08-31',
    180000,
    12000,
    600,
    80,
    12680,
    14680,
    'ACTIF',
    JSON.stringify({ beneficiaireNom: 'Mehdi Chraibi', ageBeneficiaire: 11, dureeEpargneAns: 8, periodicite: 'Mensuelle' }),
    3,
    1,
    adminId
  );

  const c4 = insertContrat.run(
    'POL-VOY-2026-0004',
    'ASSISTANCE_VOYAGE',
    'Omar Benjelloun',
    'EE390112',
    '+212 670 91 20 33',
    'o.benjelloun@exemple.ma',
    '022450000077112233445566',
    '2026-11-20',
    '2026-12-20',
    150000,
    420,
    58.8,
    50,
    528.8,
    0,
    'EN_ATTENTE_PAIEMENT',
    JSON.stringify({ zoneCouverture: 'Europe', dureeJours: 30, passeport: 'K3301982', formule: 'Essentielle' }),
    4,
    2,
    adminId
  );

  const insertEnc = db.prepare(`
    INSERT INTO encaissements (
      numero_quittance, contrat_id, type_operation, mode_paiement, montant,
      reference_bancaire, date_valeur, statut, agence_id, operateur_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertEnc.run('QUI-2026-0001', Number(c1.lastInsertRowid), 'ENCAISSEMENT_TERME', 'PRELEVEMENT_COMPTE', 1019, 'VIR-BAP-991204', '2026-11-15', 'VALIDE', 2, adminId);
  insertEnc.run('QUI-2026-0002', Number(c2.lastInsertRowid), 'ENCAISSEMENT_TERME', 'CHEQUE', 2500, 'CHQ-4489012', '2026-10-02', 'VALIDE', 2, adminId);
  insertEnc.run('QUI-2026-0003', Number(c3.lastInsertRowid), 'ENCAISSEMENT_TERME', 'PRELEVEMENT_COMPTE', 12680, 'PREL-UNI-3301', '2026-09-01', 'VALIDE', 3, adminId);
  insertEnc.run('QUI-2026-0004', Number(c3.lastInsertRowid), 'VERSEMENT_LIBRE', 'VIREMENT', 2000, 'VL-BAP-78120', '2026-11-18', 'VALIDE', 3, adminId);

  const insertDoc = db.prepare(`
    INSERT INTO documents (
      contrat_id, type_piece, nom_fichier, mime_type, taille_octets,
      statut_validation, fichier_data_url, commentaire, agence_id, upload_par_user_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sampleSvgDoc =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360"><rect width="600" height="360" fill="#f8fafc" stroke="#cbd5e1"/><text x="32" y="56" font-family="sans-serif" font-size="18" font-weight="bold" fill="#0f172a">PIÈCE JUSTIFICATIVE NUMÉRISÉE — BANCASSURANCE V3</text><text x="32" y="96" font-family="monospace" font-size="14" fill="#334155">Document archivé conforme au dossier agence</text><rect x="32" y="130" width="536" height="180" fill="#e2e8f0" rx="6"/><text x="52" y="225" font-family="sans-serif" font-size="15" fill="#475569">Aperçu documentaire certifié (scan haute résolution)</text></svg>`
    );

  insertDoc.run(Number(c1.lastInsertRowid), 'PASSEPORT', 'passeport_y_alami.svg', 'image/svg+xml', 148200, 'VALIDE', sampleSvgDoc, 'Conforme à l’original présenté au guichet.', 2, adminId);
  insertDoc.run(Number(c2.lastInsertRowid), 'TITRE_PROPRIETE', 'titre_foncier_ain_sebaa.svg', 'image/svg+xml', 412000, 'RECU', sampleSvgDoc, 'En attente de revue conformité.', 2, adminId);
  insertDoc.run(Number(c3.lastInsertRowid), 'ATTESTATION_SCOLARITE', 'certificat_scolarite_2026.svg', 'image/svg+xml', 98400, 'VALIDE', sampleSvgDoc, 'Validé pour le bénéficiaire Mehdi Chraibi.', 3, adminId);
  insertDoc.run(Number(c4.lastInsertRowid), 'CIN', 'cin_omar_benjelloun.svg', 'image/svg+xml', 112300, 'RECU', sampleSvgDoc, 'Pièce numérisée à l’ouverture du dossier.', 4, adminId);
}

initSchema();
seedReferenceData();
seedLot6Referentiels();

export function mapUserRow(row: Record<string, unknown>): Utilisateur {
  return {
    id: Number(row.id),
    matricule: String(row.matricule),
    nomComplet: String(row.nom_complet),
    email: String(row.email),
    username: String(row.username),
    profilId: Number(row.profil_id),
    profilCode: String(row.profil_code),
    profilLibelle: String(row.profil_libelle),
    societeId: Number(row.societe_id),
    societeNom: String(row.societe_nom),
    agenceId: Number(row.agence_id),
    agenceCode: String(row.agence_code),
    agenceLibelle: String(row.agence_libelle),
    actif: Boolean(row.actif),
    permissions: JSON.parse(String(row.permissions_json)) as PermissionCode[],
    createdAt: String(row.created_at),
  };
}

const USER_SELECT_SQL = `
  SELECT u.id, u.matricule, u.nom_complet, u.email, u.username, u.password_hash,
         u.profil_id, p.code AS profil_code, p.libelle AS profil_libelle, p.permissions_json,
         u.societe_id, s.raison_sociale AS societe_nom,
         u.agence_id, a.code_agence AS agence_code, a.libelle AS agence_libelle,
         u.actif, u.created_at
  FROM utilisateurs u
  JOIN profils p ON p.id = u.profil_id
  JOIN societes s ON s.id = u.societe_id
  JOIN agences a ON a.id = u.agence_id
`;

export function getUserById(id: number): Utilisateur | null {
  const row = db.prepare(`${USER_SELECT_SQL} WHERE u.id = ?`).get(id) as Record<string, unknown> | undefined;
  return row ? mapUserRow(row) : null;
}

export function getAuthUserByUsername(username: string): (Utilisateur & { passwordHash: string }) | null {
  const row = db.prepare(`${USER_SELECT_SQL} WHERE lower(u.username) = lower(?)`).get(username) as
    | (Record<string, unknown> & { password_hash: string })
    | undefined;
  if (!row) return null;
  return {
    ...mapUserRow(row),
    passwordHash: String(row.password_hash),
  };
}

export function listSocietes(): Societe[] {
  const rows = db.prepare('SELECT * FROM societes ORDER BY id').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    code: String(r.code),
    raisonSociale: String(r.raison_sociale),
    typeEtablissement: String(r.type_etablissement) as Societe['typeEtablissement'],
    actif: Boolean(r.actif),
  }));
}

export function listAgences(): Agence[] {
  const rows = db
    .prepare(
      `SELECT a.*, s.raison_sociale AS societe_nom
       FROM agences a
       JOIN societes s ON s.id = a.societe_id
       ORDER BY a.code_agence`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    societeId: Number(r.societe_id),
    societeNom: String(r.societe_nom),
    codeAgence: String(r.code_agence),
    libelle: String(r.libelle),
    ville: String(r.ville),
    adresse: String(r.adresse),
    telephone: String(r.telephone),
    actif: Boolean(r.actif),
  }));
}

export function listProfils(): Profil[] {
  const rows = db.prepare('SELECT * FROM profils ORDER BY niveau_acces DESC').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    code: String(r.code),
    libelle: String(r.libelle),
    description: String(r.description),
    niveauAcces: Number(r.niveau_acces),
    permissions: JSON.parse(String(r.permissions_json)) as PermissionCode[],
  }));
}

export function listProduits(): Produit[] {
  const rows = db.prepare('SELECT * FROM produits ORDER BY id').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    code: String(r.code) as Produit['code'],
    libelle: String(r.libelle),
    categorie: String(r.categorie),
    tauxTaxe: Number(r.taux_taxe),
    fraisDossier: Number(r.frais_dossier),
    capitalMin: Number(r.capital_min),
    capitalMax: Number(r.capital_max),
    actif: Boolean(r.actif),
  }));
}

export function listParametres(): Parametre[] {
  const rows = db.prepare('SELECT * FROM parametres ORDER BY groupe, cle').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    cle: String(r.cle),
    valeur: String(r.valeur),
    groupe: String(r.groupe),
    description: String(r.description),
    updatedAt: String(r.updated_at),
  }));
}

export function mapContratRow(r: Record<string, unknown>): Contrat {
  return {
    id: Number(r.id),
    numeroPolice: String(r.numero_police),
    produitCode: String(r.produit_code) as Contrat['produitCode'],
    produitLibelle: r.produit_libelle ? String(r.produit_libelle) : undefined,
    souscripteurNom: String(r.souscripteur_nom),
    souscripteurCin: String(r.souscripteur_cin),
    souscripteurTel: String(r.souscripteur_tel),
    souscripteurEmail: String(r.souscripteur_email),
    ribBancaire: String(r.rib_bancaire),
    dateEffet: String(r.date_effet),
    dateEcheance: String(r.date_echeance),
    capitalAssure: Number(r.capital_assure),
    primeNette: Number(r.prime_nette),
    taxes: Number(r.taxes),
    fraisDossier: Number(r.frais_dossier),
    primeTtc: Number(r.prime_ttc),
    montantEncaisse: Number(r.montant_encaisse),
    statut: String(r.statut) as Contrat['statut'],
    details: JSON.parse(String(r.details_json || '{}')),
    agenceId: Number(r.agence_id),
    agenceCode: r.agence_code ? String(r.agence_code) : undefined,
    agenceLibelle: r.agence_libelle ? String(r.agence_libelle) : undefined,
    societeId: Number(r.societe_id),
    societeNom: r.societe_nom ? String(r.societe_nom) : undefined,
    creeParUserId: Number(r.cree_par_user_id),
    creeParNom: r.cree_par_nom ? String(r.cree_par_nom) : undefined,
    motifAnnulation: r.motif_annulation ? String(r.motif_annulation) : null,
    dateAnnulation: r.date_annulation ? String(r.date_annulation) : null,
    createdAt: String(r.created_at),
  };
}

export function mapEncaissementRow(r: Record<string, unknown>): Encaissement {
  return {
    id: Number(r.id),
    numeroQuittance: String(r.numero_quittance),
    contratId: Number(r.contrat_id),
    numeroPolice: r.numero_police ? String(r.numero_police) : undefined,
    souscripteurNom: r.souscripteur_nom ? String(r.souscripteur_nom) : undefined,
    produitCode: r.produit_code ? (String(r.produit_code) as Encaissement['produitCode']) : undefined,
    typeOperation: String(r.type_operation) as Encaissement['typeOperation'],
    modePaiement: String(r.mode_paiement) as Encaissement['modePaiement'],
    montant: Number(r.montant),
    referenceBancaire: String(r.reference_bancaire),
    dateValeur: String(r.date_valeur),
    statut: String(r.statut) as Encaissement['statut'],
    agenceId: Number(r.agence_id),
    agenceLibelle: r.agence_libelle ? String(r.agence_libelle) : undefined,
    operateurId: Number(r.operateur_id),
    operateurNom: r.operateur_nom ? String(r.operateur_nom) : undefined,
    createdAt: String(r.created_at),
  };
}

export function mapDocumentRow(r: Record<string, unknown>): DocumentPiece {
  return {
    id: Number(r.id),
    contratId: Number(r.contrat_id),
    numeroPolice: r.numero_police ? String(r.numero_police) : undefined,
    souscripteurNom: r.souscripteur_nom ? String(r.souscripteur_nom) : undefined,
    typePiece: String(r.type_piece) as DocumentPiece['typePiece'],
    nomFichier: String(r.nom_fichier),
    mimeType: String(r.mime_type),
    tailleOctets: Number(r.taille_octets),
    statutValidation: String(r.statut_validation) as DocumentPiece['statutValidation'],
    fichierDataUrl: String(r.fichier_data_url),
    commentaire: String(r.commentaire || ''),
    agenceId: Number(r.agence_id),
    agenceLibelle: r.agence_libelle ? String(r.agence_libelle) : undefined,
    uploadParUserId: Number(r.upload_par_user_id),
    uploadParNom: r.upload_par_nom ? String(r.upload_par_nom) : undefined,
    createdAt: String(r.created_at),
  };
}

export function mapHistoriqueRow(r: Record<string, unknown>): HistoriqueOperation {
  return {
    id: Number(r.id),
    horodatage: String(r.horodatage),
    utilisateurId: Number(r.utilisateur_id),
    utilisateurNom: String(r.utilisateur_nom),
    profilCode: String(r.profil_code),
    agenceId: Number(r.agence_id),
    agenceLibelle: String(r.agence_libelle),
    module: String(r.module),
    action: String(r.action),
    entiteType: String(r.entite_type),
    entiteRef: String(r.entite_ref),
    details: String(r.details),
  };
}

export function listRefProfessions(): RefProfession[] {
  const rows = db.prepare('SELECT code, libelle FROM ref_professions ORDER BY libelle').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({ code: String(r.code), libelle: String(r.libelle) }));
}

export function listRefTypesRue(): RefTypeRue[] {
  const rows = db.prepare('SELECT code, libelle FROM ref_types_rue ORDER BY libelle').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({ code: String(r.code), libelle: String(r.libelle) }));
}

export function listRefLocalites(): RefLocalite[] {
  const rows = db.prepare('SELECT id, code_postal, ville, region FROM ref_localites ORDER BY ville').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    codePostal: String(r.code_postal),
    ville: String(r.ville),
    region: String(r.region),
  }));
}

export function mapClientRow(r: Record<string, unknown>): ClientRecord {
  return {
    id: Number(r.id),
    typePieceIdentite: String(r.type_piece_identite) as ClientRecord['typePieceIdentite'],
    numeroPieceIdentite: String(r.numero_piece_identite),
    nomComplet: String(r.nom_complet),
    telephone: String(r.telephone),
    email: String(r.email || ''),
    professionCode: String(r.profession_code || ''),
    typeRueCode: String(r.type_rue_code || ''),
    adresseLigne: String(r.adresse_ligne || ''),
    codePostal: String(r.code_postal || ''),
    ville: String(r.ville),
    agenceId: Number(r.agence_id),
    agenceLibelle: r.agence_libelle ? String(r.agence_libelle) : undefined,
    societeId: Number(r.societe_id),
    createdAt: String(r.created_at),
  };
}

export function logOperation(entry: Omit<HistoriqueOperation, 'id' | 'horodatage'>): void {
  db.prepare(
    `INSERT INTO historique_operations (
      utilisateur_id, utilisateur_nom, profil_code, agence_id, agence_libelle,
      module, action, entite_type, entite_ref, details
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entry.utilisateurId,
    entry.utilisateurNom,
    entry.profilCode,
    entry.agenceId,
    entry.agenceLibelle,
    entry.module,
    entry.action,
    entry.entiteType,
    entry.entiteRef,
    entry.details
  );
}
