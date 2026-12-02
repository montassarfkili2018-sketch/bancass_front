import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import type {
  ArchitectureTreeNode,
  ModePaiement,
  PermissionCode,
  ProduitCode,
  TypeOperationFinanciere,
  TypePieceDocument,
} from './src/types/bancassurance.ts';
import {
  hashPassword,
  requireAuth,
  requirePermission,
  resolveEffectiveAgenceId,
  signAuthToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  bootstrapAdminAccount,
  db,
  getAuthUserByUsername,
  getUserById,
  isAdminBootstrapped,
  listAgences,
  listParametres,
  listProduits,
  listProfils,
  listRefLocalites,
  listRefProfessions,
  listRefTypesRue,
  listSocietes,
  logOperation,
  mapClientRow,
  mapContratRow,
  mapDocumentRow,
  mapEncaissementRow,
  mapHistoriqueRow,
  mapUserRow,
} from './server/db.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

const app = express();
app.use(express.json({ limit: '8mb' }));

function parsePositiveInt(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// ============================================================================
// AUTHENTIFICATION & INITIALISATION SECURISEE
// ============================================================================

app.get('/api/auth/bootstrap-status', (_req, res) => {
  const envPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
  const bootstrapped = isAdminBootstrapped();
  res.json({
    needsAdminSetup: !bootstrapped && !envPasscode,
    envPasscodeActive: Boolean(envPasscode),
    societes: listSocietes(),
    agences: listAgences(),
  });
});

app.post('/api/auth/bootstrap-admin', (req, res) => {
  const envPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
  if (envPasscode || isAdminBootstrapped()) {
    res.status(409).json({ error: 'L’initialisation administrateur est déjà verrouillée.' });
    return;
  }

  const { nomComplet, email, username, password, seedSampleAgencyOperators, operatorSamplePassword } = req.body ?? {};
  if (
    typeof nomComplet !== 'string' ||
    nomComplet.trim().length < 3 ||
    typeof email !== 'string' ||
    !email.includes('@') ||
    typeof username !== 'string' ||
    username.trim().length < 3 ||
    typeof password !== 'string' ||
    password.length < 8
  ) {
    res.status(400).json({ error: 'Veuillez renseigner un nom, un email valide, un identifiant (min 3 car.) et un mot de passe (min 8 car.).' });
    return;
  }

  try {
    const adminUser = bootstrapAdminAccount(
      nomComplet.trim(),
      email.trim().toLowerCase(),
      username.trim().toLowerCase(),
      password,
      Boolean(seedSampleAgencyOperators),
      typeof operatorSamplePassword === 'string' ? operatorSamplePassword : undefined
    );
    const token = signAuthToken({
      uid: adminUser.id,
      username: adminUser.username,
      profilCode: adminUser.profilCode,
      agenceId: adminUser.agenceId,
      societeId: adminUser.societeId,
    });
    res.status(201).json({ token, user: adminUser });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erreur d’initialisation.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
    res.status(400).json({ error: 'Identifiant et mot de passe requis.' });
    return;
  }

  const normalizedUser = username.trim().toLowerCase();
  const envPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();

  // If ADMIN_BOOTSTRAP_PASSCODE is configured in env and no admin exists yet, materialize/verify against it
  if (envPasscode && normalizedUser === 'admin' && password === envPasscode && !isAdminBootstrapped()) {
    const adminUser = bootstrapAdminAccount(
      'Administrateur Siège',
      'admin.siege@bap-banque.ma',
      'admin',
      envPasscode,
      false
    );
    const token = signAuthToken({
      uid: adminUser.id,
      username: adminUser.username,
      profilCode: adminUser.profilCode,
      agenceId: adminUser.agenceId,
      societeId: adminUser.societeId,
    });
    res.json({ token, user: adminUser });
    return;
  }

  const user = getAuthUserByUsername(normalizedUser);
  if (!user || !user.actif) {
    res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
    return;
  }

  const envOverrideValid =
    Boolean(envPasscode) && user.profilCode === 'ADMIN_SIEGE' && password === envPasscode;
  const hashValid = verifyPassword(password, user.passwordHash);

  if (!envOverrideValid && !hashValid) {
    res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
    return;
  }

  const token = signAuthToken({
    uid: user.id,
    username: user.username,
    profilCode: user.profilCode,
    agenceId: user.agenceId,
    societeId: user.societeId,
  });

  logOperation({
    utilisateurId: user.id,
    utilisateurNom: user.nomComplet,
    profilCode: user.profilCode,
    agenceId: user.agenceId,
    agenceLibelle: user.agenceLibelle,
    module: 'Authentification',
    action: 'CONNEXION_PORTAIL',
    entiteType: 'SESSION',
    entiteRef: user.username,
    details: `Connexion réussie depuis le portail agence (${user.agenceCode}).`,
  });

  const safeUser = getUserById(user.id);
  res.json({ token, user: safeUser });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({
    user: req.currentUser,
    societes: listSocietes(),
    agences: listAgences(),
    produits: listProduits(),
  });
});

// ============================================================================
// TABLEAU DE BORD (FILTRÉ PAR AGENCE & RBAC)
// ============================================================================

app.get('/api/dashboard', requireAuth, requirePermission('DASHBOARD_VIEW'), (req: AuthenticatedRequest, res) => {
  const requestedAgenceId = parsePositiveInt(req.query.agenceId);
  const effectiveAgenceId = resolveEffectiveAgenceId(req, requestedAgenceId);

  const whereClause = effectiveAgenceId ? 'WHERE c.agence_id = ?' : '';
  const params = effectiveAgenceId ? [effectiveAgenceId] : [];

  const summary = db
    .prepare(
      `SELECT
         COUNT(*) AS totalContrats,
         SUM(CASE WHEN statut = 'ACTIF' THEN 1 ELSE 0 END) AS contratsActifs,
         SUM(CASE WHEN statut = 'EN_ATTENTE_PAIEMENT' THEN 1 ELSE 0 END) AS contratsAttente,
         SUM(CASE WHEN statut = 'ANNULE' THEN 1 ELSE 0 END) AS contratsAnnules,
         COALESCE(SUM(CASE WHEN statut != 'ANNULE' THEN prime_ttc ELSE 0 END), 0) AS primeTotaleTtc,
         COALESCE(SUM(CASE WHEN statut != 'ANNULE' THEN montant_encaisse ELSE 0 END), 0) AS totalEncaisse
       FROM contrats c ${whereClause}`
    )
    .get(...params) as Record<string, number>;

  const docWhere = effectiveAgenceId ? "WHERE statut_validation = 'RECU' AND agence_id = ?" : "WHERE statut_validation = 'RECU'";
  const docCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM documents ${docWhere}`).get(...params) as { cnt: number }).cnt;

  const repartitionRows = db
    .prepare(
      `SELECT p.code AS produitCode, p.libelle,
              COUNT(c.id) AS count,
              COALESCE(SUM(CASE WHEN c.statut != 'ANNULE' THEN c.prime_ttc ELSE 0 END), 0) AS montantTtc
       FROM produits p
       LEFT JOIN contrats c ON c.produit_code = p.code ${effectiveAgenceId ? 'AND c.agence_id = ?' : ''}
       GROUP BY p.code, p.libelle
       ORDER BY p.id`
    )
    .all(...params) as Array<{ produitCode: ProduitCode; libelle: string; count: number; montantTtc: number }>;

  const derniersContratsRows = db
    .prepare(
      `SELECT c.*, p.libelle AS produit_libelle, a.code_agence AS agence_code, a.libelle AS agence_libelle,
              s.raison_sociale AS societe_nom, u.nom_complet AS cree_par_nom
       FROM contrats c
       JOIN produits p ON p.code = c.produit_code
       JOIN agences a ON a.id = c.agence_id
       JOIN societes s ON s.id = c.societe_id
       JOIN utilisateurs u ON u.id = c.cree_par_user_id
       ${whereClause}
       ORDER BY c.id DESC
       LIMIT 6`
    )
    .all(...params) as Array<Record<string, unknown>>;

  const opsWhere = effectiveAgenceId ? 'WHERE agence_id = ?' : '';
  const opsRows = db
    .prepare(`SELECT * FROM historique_operations ${opsWhere} ORDER BY id DESC LIMIT 8`)
    .all(...params) as Array<Record<string, unknown>>;

  const primeTotaleTtc = Number(summary.primeTotaleTtc || 0);
  const totalEncaisse = Number(summary.totalEncaisse || 0);

  res.json({
    totalContrats: Number(summary.totalContrats || 0),
    contratsActifs: Number(summary.contratsActifs || 0),
    contratsAttente: Number(summary.contratsAttente || 0),
    contratsAnnules: Number(summary.contratsAnnules || 0),
    primeTotaleTtc,
    totalEncaisse,
    resteAEncaisser: Math.max(0, Number((primeTotaleTtc - totalEncaisse).toFixed(2))),
    piecesEnAttente: Number(docCount || 0),
    repartitionProduits: repartitionRows.map((r) => ({
      produitCode: r.produitCode,
      libelle: r.libelle,
      count: Number(r.count || 0),
      montantTtc: Number(r.montantTtc || 0),
    })),
    derniersContrats: derniersContratsRows.map(mapContratRow),
    dernieresOperations: opsRows.map(mapHistoriqueRow),
  });
});

// ============================================================================
// SOUSCRIPTION & GESTION DES CONTRATS
// ============================================================================

app.post('/api/contrats/souscription', requireAuth, requirePermission('SOUSCRIPTION_CREATE'), (req: AuthenticatedRequest, res) => {
  const user = req.currentUser!;
  const body = req.body ?? {};
  const produitCode = body.produitCode as ProduitCode;
  const produit = db.prepare('SELECT * FROM produits WHERE code = ? AND actif = 1').get(produitCode) as Record<string, unknown> | undefined;
  if (!produit) {
    res.status(400).json({ error: 'Produit d’assurance invalide ou inactif.' });
    return;
  }

  const souscripteurNom = String(body.souscripteurNom || '').trim();
  const souscripteurCin = String(body.souscripteurCin || '').trim().toUpperCase();
  const souscripteurTel = String(body.souscripteurTel || '').trim();
  const souscripteurEmail = String(body.souscripteurEmail || '').trim();
  const ribBancaire = String(body.ribBancaire || '').replace(/\s+/g, '');
  const dateEffet = String(body.dateEffet || '').trim();
  const dateEcheance = String(body.dateEcheance || '').trim();
  const capitalAssure = Number(body.capitalAssure);
  const details = typeof body.details === 'object' && body.details !== null ? body.details : {};

  if (!souscripteurNom || !souscripteurCin || !souscripteurTel || !ribBancaire || !dateEffet || !dateEcheance) {
    res.status(400).json({ error: 'Tous les champs obligatoires du souscripteur et du RIB doivent être renseignés.' });
    return;
  }
  if (!Number.isFinite(capitalAssure) || capitalAssure < Number(produit.capital_min) || capitalAssure > Number(produit.capital_max)) {
    res.status(400).json({
      error: `Le capital assuré doit être compris entre ${produit.capital_min} et ${produit.capital_max} TND.`,
    });
    return;
  }

  // Calcul tarifaire côté serveur selon le produit
  let primeNette = 0;
  if (produitCode === 'ASSISTANCE_VOYAGE') {
    const duree = Math.max(7, Number(details.dureeJours || 30));
    const coefZone = details.zoneCouverture === 'Espace Schengen & Monde' ? 1.35 : 1.0;
    primeNette = Number((280 + duree * 4.5 * coefZone + capitalAssure * 0.0008).toFixed(3));
  } else if (produitCode === 'INCENDIE') {
    const tauxIncendie = details.natureBien === 'Entrepôt commercial' ? 0.0022 : 0.0014;
    primeNette = Number((capitalAssure * tauxIncendie).toFixed(3));
  } else {
    // UNIVERSITY_INVESTI : versement initial choisi ou calculé
    const versementInitial = Number(details.versementInitial || 5000);
    primeNette = Number(Math.max(1000, versementInitial).toFixed(3));
  }

  const taxes = Number((primeNette * Number(produit.taux_taxe)).toFixed(3));
  const fraisDossier = Number(produit.frais_dossier);
  const primeTtc = Number((primeNette + taxes + fraisDossier).toFixed(3));

  // Agence cible : si Admin Siège peut choisir, sinon agence de l'utilisateur
  const requestedAgenceId = parsePositiveInt(body.agenceId);
  const targetAgenceId = user.permissions.includes('SCOPE_ALL_AGENCIES') && requestedAgenceId ? requestedAgenceId : user.agenceId;
  const agenceRow = db.prepare('SELECT id, societe_id, libelle FROM agences WHERE id = ?').get(targetAgenceId) as
    | { id: number; societe_id: number; libelle: string }
    | undefined;
  if (!agenceRow) {
    res.status(400).json({ error: 'Agence d’affectation invalide.' });
    return;
  }

  const prefixMap: Record<ProduitCode, string> = {
    ASSISTANCE_VOYAGE: 'POL-VOY',
    INCENDIE: 'POL-INC',
    UNIVERSITY_INVESTI: 'POL-UNI',
  };
  const seq = (db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM contrats').get() as { next_id: number }).next_id;
  const numeroPolice = `${prefixMap[produitCode]}-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;

  const encaisserImmediatement = Boolean(body.encaisserImmediatement);
  const modePaiement = (body.modePaiement || 'PRELEVEMENT_COMPTE') as ModePaiement;
  const montantEncaisse = encaisserImmediatement ? primeTtc : 0;
  const statut = encaisserImmediatement ? 'ACTIF' : 'EN_ATTENTE_PAIEMENT';

  const insertResult = db
    .prepare(
      `INSERT INTO contrats (
        numero_police, produit_code, souscripteur_nom, souscripteur_cin, souscripteur_tel,
        souscripteur_email, rib_bancaire, date_effet, date_echeance, capital_assure,
        prime_nette, taxes, frais_dossier, prime_ttc, montant_encaisse, statut,
        details_json, agence_id, societe_id, cree_par_user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      numeroPolice,
      produitCode,
      souscripteurNom,
      souscripteurCin,
      souscripteurTel,
      souscripteurEmail,
      ribBancaire,
      dateEffet,
      dateEcheance,
      capitalAssure,
      primeNette,
      taxes,
      fraisDossier,
      primeTtc,
      montantEncaisse,
      statut,
      JSON.stringify(details),
      agenceRow.id,
      agenceRow.societe_id,
      user.id
    );

  const contratId = Number(insertResult.lastInsertRowid);

  if (encaisserImmediatement) {
    const qSeq = (db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM encaissements').get() as { next_id: number }).next_id;
    const numeroQuittance = `QUI-${new Date().getFullYear()}-${String(qSeq).padStart(4, '0')}`;
    db.prepare(
      `INSERT INTO encaissements (
        numero_quittance, contrat_id, type_operation, mode_paiement, montant,
        reference_bancaire, date_valeur, statut, agence_id, operateur_id
      ) VALUES (?, ?, 'ENCAISSEMENT_TERME', ?, ?, ?, ?, 'VALIDE', ?, ?)`
    ).run(
      numeroQuittance,
      contratId,
      modePaiement,
      primeTtc,
      `SOUS-${numeroPolice}`,
      new Date().toISOString().slice(0, 10),
      agenceRow.id,
      user.id
    );
  }

  logOperation({
    utilisateurId: user.id,
    utilisateurNom: user.nomComplet,
    profilCode: user.profilCode,
    agenceId: agenceRow.id,
    agenceLibelle: agenceRow.libelle,
    module: 'Souscription',
    action: 'CREATION_CONTRAT',
    entiteType: 'CONTRAT',
    entiteRef: numeroPolice,
    details: `Souscription ${produit.libelle} pour ${souscripteurNom} (${primeTtc.toFixed(3)} TND).`,
  });

  const createdRow = db
    .prepare(
      `SELECT c.*, p.libelle AS produit_libelle, a.code_agence AS agence_code, a.libelle AS agence_libelle,
              s.raison_sociale AS societe_nom, u.nom_complet AS cree_par_nom
       FROM contrats c
       JOIN produits p ON p.code = c.produit_code
       JOIN agences a ON a.id = c.agence_id
       JOIN societes s ON s.id = c.societe_id
       JOIN utilisateurs u ON u.id = c.cree_par_user_id
       WHERE c.id = ?`
    )
    .get(contratId) as Record<string, unknown>;

  res.status(201).json({ contrat: mapContratRow(createdRow) });
});

// ============================================================================
// GESTION DOCUMENTAIRE — ENVOI DES PIECES SCANNEES
// ============================================================================

app.get('/api/documents', requireAuth, requirePermission('CONSULTATION_CONTRATS'), (req: AuthenticatedRequest, res) => {
  const effectiveAgenceId = resolveEffectiveAgenceId(req, parsePositiveInt(req.query.agenceId));
  const contratId = parsePositiveInt(req.query.contratId);

  const conditions: string[] = [];
  const params: Array<number | string> = [];
  if (effectiveAgenceId) {
    conditions.push('d.agence_id = ?');
    params.push(effectiveAgenceId);
  }
  if (contratId) {
    conditions.push('d.contrat_id = ?');
    params.push(contratId);
  }
  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = db
    .prepare(
      `SELECT d.*, c.numero_police, c.souscripteur_nom, a.libelle AS agence_libelle, u.nom_complet AS upload_par_nom
       FROM documents d
       JOIN contrats c ON c.id = d.contrat_id
       JOIN agences a ON a.id = d.agence_id
       JOIN utilisateurs u ON u.id = d.upload_par_user_id
       ${whereSql}
       ORDER BY d.id DESC`
    )
    .all(...params) as Array<Record<string, unknown>>;

  res.json({ documents: rows.map(mapDocumentRow) });
});

app.post('/api/documents', requireAuth, requirePermission('DOCUMENTS_UPLOAD'), (req: AuthenticatedRequest, res) => {
  const user = req.currentUser!;
  const body = req.body ?? {};
  const contratId = parsePositiveInt(body.contratId);
  const typePiece = String(body.typePiece || '') as TypePieceDocument;
  const nomFichier = String(body.nomFichier || '').trim();
  const mimeType = String(body.mimeType || '').trim();
  const tailleOctets = Number(body.tailleOctets || 0);
  const fichierDataUrl = String(body.fichierDataUrl || '');
  const commentaire = String(body.commentaire || '').trim();

  if (!contratId || !nomFichier || !fichierDataUrl) {
    res.status(400).json({ error: 'Contrat, type de pièce et fichier numérisé sont requis.' });
    return;
  }

  const allowedMime = ['application/pdf', 'image/jpeg', 'image/png'];
  if (!allowedMime.includes(mimeType)) {
    res.status(400).json({ error: 'Format de fichier non autorisé (PDF, JPG, PNG uniquement).' });
    return;
  }
  if (!fichierDataUrl.startsWith('data:')) {
    res.status(400).json({ error: 'Contenu de pièce invalide.' });
    return;
  }

  const contrat = db.prepare('SELECT id, numero_police, agence_id FROM contrats WHERE id = ?').get(contratId) as
    | { id: number; numero_police: string; agence_id: number }
    | undefined;
  if (!contrat) {
    res.status(404).json({ error: 'Contrat introuvable.' });
    return;
  }
  if (!user.permissions.includes('SCOPE_ALL_AGENCIES') && contrat.agence_id !== user.agenceId) {
    res.status(403).json({ error: 'Accès refusé : ce contrat appartient à une autre agence.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO documents (
        contrat_id, type_piece, nom_fichier, mime_type, taille_octets,
        statut_validation, fichier_data_url, commentaire, agence_id, upload_par_user_id
      ) VALUES (?, ?, ?, ?, ?, 'RECU', ?, ?, ?, ?)`
    )
    .run(contrat.id, typePiece, nomFichier, mimeType, tailleOctets, fichierDataUrl, commentaire, contrat.agence_id, user.id);

  const docId = Number(result.lastInsertRowid);
  logOperation({
    utilisateurId: user.id,
    utilisateurNom: user.nomComplet,
    profilCode: user.profilCode,
    agenceId: user.agenceId,
    agenceLibelle: user.agenceLibelle,
    module: 'Gestion documentaire',
    action: 'ENVOI_PIECE_SCANNEE',
    entiteType: 'DOCUMENT',
    entiteRef: `${contrat.numero_police} (${typePiece})`,
    details: `Dépôt de la pièce scannée ${nomFichier} (${Math.round(tailleOctets / 1024)} Ko).`,
  });

  const row = db
    .prepare(
      `SELECT d.*, c.numero_police, c.souscripteur_nom, a.libelle AS agence_libelle, u.nom_complet AS upload_par_nom
       FROM documents d
       JOIN contrats c ON c.id = d.contrat_id
       JOIN agences a ON a.id = d.agence_id
       JOIN utilisateurs u ON u.id = d.upload_par_user_id
       WHERE d.id = ?`
    )
    .get(docId) as Record<string, unknown>;

  res.status(201).json({ document: mapDocumentRow(row) });
});

app.patch('/api/documents/:id/validation', requireAuth, requirePermission('DOCUMENTS_VALIDATE'), (req: AuthenticatedRequest, res) => {
  const user = req.currentUser!;
  const docId = parsePositiveInt(req.params.id);
  const statutValidation = String(req.body?.statutValidation || '');
  const commentaire = String(req.body?.commentaire || '').trim();

  if (!docId || !['VALIDE', 'REJETE'].includes(statutValidation)) {
    res.status(400).json({ error: 'Statut de validation invalide.' });
    return;
  }

  const doc = db
    .prepare(
      `SELECT d.id, d.agence_id, d.type_piece, c.numero_police
       FROM documents d JOIN contrats c ON c.id = d.contrat_id
       WHERE d.id = ?`
    )
    .get(docId) as { id: number; agence_id: number; type_piece: string; numero_police: string } | undefined;

  if (!doc) {
    res.status(404).json({ error: 'Pièce justificative introuvable.' });
    return;
  }
  if (!user.permissions.includes('SCOPE_ALL_AGENCIES') && doc.agence_id !== user.agenceId) {
    res.status(403).json({ error: 'Accès refusé pour une pièce d’une autre agence.' });
    return;
  }

  db.prepare('UPDATE documents SET statut_validation = ?, commentaire = ? WHERE id = ?').run(
    statutValidation,
    commentaire,
    docId
  );

  logOperation({
    utilisateurId: user.id,
    utilisateurNom: user.nomComplet,
    profilCode: user.profilCode,
    agenceId: user.agenceId,
    agenceLibelle: user.agenceLibelle,
    module: 'Gestion documentaire',
    action: statutValidation === 'VALIDE' ? 'VALIDATION_PIECE' : 'REJET_PIECE',
    entiteType: 'DOCUMENT',
    entiteRef: `${doc.numero_police} (${doc.type_piece})`,
    details: commentaire || `Statut modifié vers ${statutValidation}.`,
  });

  res.json({ ok: true });
});

// ============================================================================
// GESTION FINANCIERE — ENCAISSEMENT TERME, VERSEMENT LIBRE, ANNULATION
// ============================================================================

app.post('/api/finance/encaissement', requireAuth, requirePermission('FINANCE_ENCAISSEMENT'), (req: AuthenticatedRequest, res) => {
  const user = req.currentUser!;
  const body = req.body ?? {};
  const idempotencyKey = typeof req.headers['x-idempotency-key'] === 'string'
    ? req.headers['x-idempotency-key'].trim()
    : '';
  const contratId = parsePositiveInt(body.contratId);
  const typeOperation = (body.typeOperation || 'ENCAISSEMENT_TERME') as TypeOperationFinanciere;
  const modePaiement = (body.modePaiement || 'PRELEVEMENT_COMPTE') as ModePaiement;
  const montant = Number(body.montant);
  const referenceBancaire = String(body.referenceBancaire || '').trim();
  const dateValeur = String(body.dateValeur || new Date().toISOString().slice(0, 10));

  if (idempotencyKey) {
    const existing = db
      .prepare(
        `SELECT e.numero_quittance, c.montant_encaisse, c.statut
         FROM encaissements e JOIN contrats c ON c.id = e.contrat_id
         WHERE e.idempotency_key = ?`
      )
      .get(idempotencyKey) as { numero_quittance: string; montant_encaisse: number; statut: string } | undefined;
    if (existing) {
      res.status(200).json({
        numeroQuittance: existing.numero_quittance,
        nouveauMontantEncaisse: Number(existing.montant_encaisse),
        statutContrat: existing.statut,
        idempotentReplay: true,
      });
      return;
    }
  }

  if (typeOperation === 'VERSEMENT_LIBRE' && !user.permissions.includes('FINANCE_VERSEMENT_LIBRE')) {
    res.status(403).json({ error: 'Habilitation VERSEMENT_LIBRE requise.' });
    return;
  }
  if (!contratId || !Number.isFinite(montant) || montant <= 0 || montant > 50000000 || !referenceBancaire) {
    res.status(400).json({ error: 'Contrat, montant valide (> 0) et référence bancaire sont obligatoires.' });
    return;
  }

  const contrat = db
    .prepare('SELECT id, numero_police, produit_code, prime_ttc, montant_encaisse, statut, agence_id FROM contrats WHERE id = ?')
    .get(contratId) as
    | {
        id: number;
        numero_police: string;
        produit_code: ProduitCode;
        prime_ttc: number;
        montant_encaisse: number;
        statut: string;
        agence_id: number;
      }
    | undefined;

  if (!contrat) {
    res.status(404).json({ error: 'Contrat introuvable.' });
    return;
  }
  if (!user.permissions.includes('SCOPE_ALL_AGENCIES') && contrat.agence_id !== user.agenceId) {
    res.status(403).json({ error: 'Opération refusée : contrat rattaché à une autre agence.' });
    return;
  }
  if (contrat.statut === 'ANNULE') {
    res.status(400).json({ error: 'Impossible d’encaisser sur un contrat annulé.' });
    return;
  }
  if (typeOperation === 'VERSEMENT_LIBRE' && contrat.produit_code !== 'UNIVERSITY_INVESTI') {
    res.status(400).json({ error: 'Le versement libre est réservé aux contrats épargne UNIVERSITY INVESTI.' });
    return;
  }

  const qSeq = (db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM encaissements').get() as { next_id: number }).next_id;
  const numeroQuittance = `QUI-${new Date().getFullYear()}-${String(qSeq).padStart(4, '0')}`;

  db.prepare(
    `INSERT INTO encaissements (
      idempotency_key, numero_quittance, contrat_id, type_operation, mode_paiement, montant,
      reference_bancaire, date_valeur, statut, agence_id, operateur_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'VALIDE', ?, ?)`
  ).run(
    idempotencyKey || null,
    numeroQuittance,
    contrat.id,
    typeOperation,
    modePaiement,
    montant,
    referenceBancaire,
    dateValeur,
    contrat.agence_id,
    user.id
  );

  const nouveauMontant = Number((Number(contrat.montant_encaisse) + montant).toFixed(3));
  const nouveauStatut = nouveauMontant >= Number(contrat.prime_ttc) ? 'ACTIF' : contrat.statut;
  db.prepare('UPDATE contrats SET montant_encaisse = ?, statut = ? WHERE id = ?').run(
    nouveauMontant,
    nouveauStatut,
    contrat.id
  );

  logOperation({
    utilisateurId: user.id,
    utilisateurNom: user.nomComplet,
    profilCode: user.profilCode,
    agenceId: user.agenceId,
    agenceLibelle: user.agenceLibelle,
    module: 'Gestion financière',
    action: typeOperation,
    entiteType: 'QUITTANCE',
    entiteRef: numeroQuittance,
    details: `${typeOperation === 'VERSEMENT_LIBRE' ? 'Versement libre' : 'Encaissement terme'} de ${montant.toFixed(3)} TND sur ${contrat.numero_police} (${modePaiement}).`,
  });

  res.status(201).json({ numeroQuittance, nouveauMontantEncaisse: nouveauMontant, statutContrat: nouveauStatut });
});

app.post('/api/finance/annulation', requireAuth, requirePermission('FINANCE_ANNULATION'), (req: AuthenticatedRequest, res) => {
  const user = req.currentUser!;
  const contratId = parsePositiveInt(req.body?.contratId);
  const motif = String(req.body?.motif || '').trim();
  const rembourser = Boolean(req.body?.rembourser);

  if (!contratId || motif.length < 5) {
    res.status(400).json({ error: 'Contrat et motif détaillé (min 5 caractères) obligatoires.' });
    return;
  }

  const contrat = db
    .prepare('SELECT id, numero_police, montant_encaisse, statut, agence_id FROM contrats WHERE id = ?')
    .get(contratId) as
    | { id: number; numero_police: string; montant_encaisse: number; statut: string; agence_id: number }
    | undefined;

  if (!contrat) {
    res.status(404).json({ error: 'Contrat introuvable.' });
    return;
  }
  if (!user.permissions.includes('SCOPE_ALL_AGENCIES') && contrat.agence_id !== user.agenceId) {
    res.status(403).json({ error: 'Annulation refusée : contrat hors périmètre agence.' });
    return;
  }
  if (contrat.statut === 'ANNULE') {
    res.status(400).json({ error: 'Ce contrat est déjà annulé.' });
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  db.prepare(
    "UPDATE contrats SET statut = 'ANNULE', motif_annulation = ?, date_annulation = ? WHERE id = ?"
  ).run(motif, today, contrat.id);

  if (rembourser && Number(contrat.montant_encaisse) > 0) {
    const qSeq = (db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM encaissements').get() as { next_id: number }).next_id;
    const numeroQuittance = `RMB-${new Date().getFullYear()}-${String(qSeq).padStart(4, '0')}`;
    db.prepare(
      `INSERT INTO encaissements (
        numero_quittance, contrat_id, type_operation, mode_paiement, montant,
        reference_bancaire, date_valeur, statut, agence_id, operateur_id
      ) VALUES (?, ?, 'REMBOURSEMENT_ANNULATION', 'VIREMENT', ?, ?, ?, 'VALIDE', ?, ?)`
    ).run(
      numeroQuittance,
      contrat.id,
      -Number(contrat.montant_encaisse),
      `ANN-${contrat.numero_police}`,
      today,
      contrat.agence_id,
      user.id
    );
  }

  logOperation({
    utilisateurId: user.id,
    utilisateurNom: user.nomComplet,
    profilCode: user.profilCode,
    agenceId: user.agenceId,
    agenceLibelle: user.agenceLibelle,
    module: 'Gestion financière',
    action: 'ANNULATION_CONTRAT',
    entiteType: 'CONTRAT',
    entiteRef: contrat.numero_police,
    details: `Annulation du contrat ${contrat.numero_police}. Motif : ${motif}`,
  });

  res.json({ ok: true });
});

// ============================================================================
// CONSULTATION — RECHERCHE CONTRATS, SITUATION REGLEMENTS, HISTORIQUE
// ============================================================================

app.get('/api/consultation/contrats', requireAuth, requirePermission('CONSULTATION_CONTRATS'), (req: AuthenticatedRequest, res) => {
  const effectiveAgenceId = resolveEffectiveAgenceId(req, parsePositiveInt(req.query.agenceId));
  const q = String(req.query.q || '').trim().toLowerCase();
  const produitCode = String(req.query.produitCode || '').trim();
  const statut = String(req.query.statut || '').trim();

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (effectiveAgenceId) {
    conditions.push('c.agence_id = ?');
    params.push(effectiveAgenceId);
  }
  if (produitCode) {
    conditions.push('c.produit_code = ?');
    params.push(produitCode);
  }
  if (statut) {
    conditions.push('c.statut = ?');
    params.push(statut);
  }
  if (q) {
    conditions.push('(lower(c.numero_police) LIKE ? OR lower(c.souscripteur_nom) LIKE ? OR lower(c.souscripteur_cin) LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.min(100, parsePositiveInt(req.query.limit) ?? 100);
  const rows = db
    .prepare(
      `SELECT c.*, p.libelle AS produit_libelle, a.code_agence AS agence_code, a.libelle AS agence_libelle,
              s.raison_sociale AS societe_nom, u.nom_complet AS cree_par_nom
       FROM contrats c
       JOIN produits p ON p.code = c.produit_code
       JOIN agences a ON a.id = c.agence_id
       JOIN societes s ON s.id = c.societe_id
       JOIN utilisateurs u ON u.id = c.cree_par_user_id
       ${whereSql}
       ORDER BY c.id DESC
       LIMIT ?`
    )
    .all(...params, limit) as Array<Record<string, unknown>>;

  res.json({ contrats: rows.map(mapContratRow) });
});

app.get('/api/consultation/reglements', requireAuth, requirePermission('CONSULTATION_REGLEMENTS'), (req: AuthenticatedRequest, res) => {
  const effectiveAgenceId = resolveEffectiveAgenceId(req, parsePositiveInt(req.query.agenceId));
  const typeOperation = String(req.query.typeOperation || '').trim();

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (effectiveAgenceId) {
    conditions.push('e.agence_id = ?');
    params.push(effectiveAgenceId);
  }
  if (typeOperation) {
    conditions.push('e.type_operation = ?');
    params.push(typeOperation);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.min(100, parsePositiveInt(req.query.limit) ?? 100);
  const rows = db
    .prepare(
      `SELECT e.*, c.numero_police, c.souscripteur_nom, c.produit_code, a.libelle AS agence_libelle,
              u.nom_complet AS operateur_nom
       FROM encaissements e
       JOIN contrats c ON c.id = e.contrat_id
       JOIN agences a ON a.id = e.agence_id
       JOIN utilisateurs u ON u.id = e.operateur_id
       ${whereSql}
       ORDER BY e.id DESC
       LIMIT ?`
    )
    .all(...params, limit) as Array<Record<string, unknown>>;

  res.json({ reglements: rows.map(mapEncaissementRow) });
});

app.get('/api/consultation/historique', requireAuth, requirePermission('CONSULTATION_HISTORIQUE'), (req: AuthenticatedRequest, res) => {
  const effectiveAgenceId = resolveEffectiveAgenceId(req, parsePositiveInt(req.query.agenceId));
  const moduleFilter = String(req.query.module || '').trim();

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (effectiveAgenceId) {
    conditions.push('agence_id = ?');
    params.push(effectiveAgenceId);
  }
  if (moduleFilter) {
    conditions.push('module = ?');
    params.push(moduleFilter);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM historique_operations ${whereSql} ORDER BY id DESC LIMIT 120`)
    .all(...params) as Array<Record<string, unknown>>;

  res.json({ historique: rows.map(mapHistoriqueRow) });
});

// ============================================================================
// LOT 6 — CLIENTS & REFERENTIELS (PROFESSIONS, TYPES DE RUE, LOCALITES)
// ============================================================================

app.get('/api/referentiels', requireAuth, (_req, res) => {
  res.json({
    professions: listRefProfessions(),
    typesRue: listRefTypesRue(),
    localites: listRefLocalites(),
  });
});

app.get('/api/clients', requireAuth, requirePermission('CONSULTATION_CONTRATS'), (req: AuthenticatedRequest, res) => {
  const effectiveAgenceId = resolveEffectiveAgenceId(req, parsePositiveInt(req.query.agenceId));
  const q = String(req.query.q || '').trim().toLowerCase();
  const limit = Math.min(100, parsePositiveInt(req.query.limit) ?? 50);

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (effectiveAgenceId) {
    conditions.push('c.agence_id = ?');
    params.push(effectiveAgenceId);
  }
  if (q) {
    conditions.push('(lower(c.nom_complet) LIKE ? OR lower(c.numero_piece_identite) LIKE ? OR lower(c.ville) LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT c.*, a.libelle AS agence_libelle
       FROM clients c
       JOIN agences a ON a.id = c.agence_id
       ${whereSql}
       ORDER BY c.id DESC
       LIMIT ?`
    )
    .all(...params, limit) as Array<Record<string, unknown>>;

  res.json({ clients: rows.map(mapClientRow) });
});

app.post('/api/clients', requireAuth, requirePermission('SOUSCRIPTION_CREATE'), (req: AuthenticatedRequest, res) => {
  const user = req.currentUser!;
  const body = req.body ?? {};
  const typePieceIdentite = String(body.typePieceIdentite || 'CIN').trim();
  const numeroPieceIdentite = String(body.numeroPieceIdentite || '').trim().toUpperCase();
  const nomComplet = String(body.nomComplet || '').trim();
  const telephone = String(body.telephone || '').trim();
  const email = String(body.email || '').trim();
  const professionCode = String(body.professionCode || '').trim();
  const typeRueCode = String(body.typeRueCode || '').trim();
  const adresseLigne = String(body.adresseLigne || '').trim();
  const codePostal = String(body.codePostal || '').trim();
  const ville = String(body.ville || '').trim();

  if (!['CIN', 'PASSEPORT', 'RC'].includes(typePieceIdentite) || numeroPieceIdentite.length < 4 || nomComplet.length < 3 || !telephone || !ville) {
    res.status(400).json({ error: 'Pièce d’identité, nom complet, téléphone et ville sont obligatoires.' });
    return;
  }
  if (codePostal && !/^[0-9]{5}$/.test(codePostal)) {
    res.status(400).json({ error: 'Le code postal doit comporter exactement 5 chiffres.' });
    return;
  }

  try {
    const info = db
      .prepare(
        `INSERT INTO clients (
          type_piece_identite, numero_piece_identite, nom_complet, telephone, email,
          profession_code, type_rue_code, adresse_ligne, code_postal, ville, agence_id, societe_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        typePieceIdentite,
        numeroPieceIdentite,
        nomComplet,
        telephone,
        email,
        professionCode,
        typeRueCode,
        adresseLigne,
        codePostal,
        ville,
        user.agenceId,
        user.societeId
      );

    logOperation({
      utilisateurId: user.id,
      utilisateurNom: user.nomComplet,
      profilCode: user.profilCode,
      agenceId: user.agenceId,
      agenceLibelle: user.agenceLibelle,
      module: 'Référentiel Clients',
      action: 'CREATION_CLIENT',
      entiteType: 'CLIENT',
      entiteRef: numeroPieceIdentite,
      details: `Enregistrement fiche client ${nomComplet} (${ville}).`,
    });

    const row = db
      .prepare('SELECT c.*, a.libelle AS agence_libelle FROM clients c JOIN agences a ON a.id = c.agence_id WHERE c.id = ?')
      .get(Number(info.lastInsertRowid)) as Record<string, unknown>;
    res.status(201).json({ client: mapClientRow(row) });
  } catch {
    res.status(409).json({ error: 'Un client existe déjà avec ce numéro de pièce d’identité.' });
  }
});

// ============================================================================
// ADMINISTRATION — UTILISATEURS, PROFILS, AGENCES, PARAMETRAGE
// ============================================================================

app.get('/api/admin/overview', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.currentUser!;
  const hasAnyAdmin =
    user.permissions.includes('ADMIN_UTILISATEURS') ||
    user.permissions.includes('ADMIN_PROFILS') ||
    user.permissions.includes('ADMIN_AGENCES') ||
    user.permissions.includes('ADMIN_PARAMETRAGE');

  if (!hasAnyAdmin) {
    res.status(403).json({ error: 'Accès réservé à l’administration.' });
    return;
  }

  const scopeAll = user.permissions.includes('SCOPE_ALL_AGENCIES');
  const usersSql = `
    SELECT u.id, u.matricule, u.nom_complet, u.email, u.username,
           u.profil_id, p.code AS profil_code, p.libelle AS profil_libelle, p.permissions_json,
           u.societe_id, s.raison_sociale AS societe_nom,
           u.agence_id, a.code_agence AS agence_code, a.libelle AS agence_libelle,
           u.actif, u.created_at
    FROM utilisateurs u
    JOIN profils p ON p.id = u.profil_id
    JOIN societes s ON s.id = u.societe_id
    JOIN agences a ON a.id = u.agence_id
    ${scopeAll ? '' : 'WHERE u.agence_id = ?'}
    ORDER BY u.id
  `;
  const userRows = (scopeAll
    ? db.prepare(usersSql).all()
    : db.prepare(usersSql).all(user.agenceId)) as Array<Record<string, unknown>>;

  res.json({
    utilisateurs: userRows.map(mapUserRow),
    profils: listProfils(),
    agences: listAgences(),
    societes: listSocietes(),
    parametres: listParametres(),
    produits: listProduits(),
  });
});

app.post('/api/admin/utilisateurs', requireAuth, requirePermission('ADMIN_UTILISATEURS'), (req: AuthenticatedRequest, res) => {
  const actor = req.currentUser!;
  const body = req.body ?? {};
  const nomComplet = String(body.nomComplet || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const username = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');
  const profilId = parsePositiveInt(body.profilId);
  const requestedAgenceId = parsePositiveInt(body.agenceId);

  if (!nomComplet || !email.includes('@') || username.length < 3 || password.length < 6 || !profilId) {
    res.status(400).json({ error: 'Données utilisateur invalides (mot de passe min 6 caractères).' });
    return;
  }

  const targetAgenceId = actor.permissions.includes('SCOPE_ALL_AGENCIES') && requestedAgenceId ? requestedAgenceId : actor.agenceId;
  const agence = db.prepare('SELECT id, societe_id, libelle FROM agences WHERE id = ?').get(targetAgenceId) as
    | { id: number; societe_id: number; libelle: string }
    | undefined;
  if (!agence) {
    res.status(400).json({ error: 'Agence invalide.' });
    return;
  }

  const profil = db.prepare('SELECT id, code FROM profils WHERE id = ?').get(profilId) as { id: number; code: string } | undefined;
  if (!profil) {
    res.status(400).json({ error: 'Profil invalide.' });
    return;
  }
  if (!actor.permissions.includes('SCOPE_ALL_AGENCIES') && profil.code === 'ADMIN_SIEGE') {
    res.status(403).json({ error: 'Un Chef d’Agence ne peut pas créer de compte Administrateur Siège.' });
    return;
  }

  const matricule = `MAT-${String(Math.floor(1000 + Math.random() * 8999))}`;
  try {
    const info = db
      .prepare(
        `INSERT INTO utilisateurs (matricule, nom_complet, email, username, password_hash, profil_id, societe_id, agence_id, actif)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(matricule, nomComplet, email, username, hashPassword(password), profil.id, agence.societe_id, agence.id);

    const newUser = getUserById(Number(info.lastInsertRowid));
    logOperation({
      utilisateurId: actor.id,
      utilisateurNom: actor.nomComplet,
      profilCode: actor.profilCode,
      agenceId: actor.agenceId,
      agenceLibelle: actor.agenceLibelle,
      module: 'Administration',
      action: 'CREATION_UTILISATEUR',
      entiteType: 'UTILISATEUR',
      entiteRef: username,
      details: `Création du compte ${nomComplet} (${profil.code}) affecté à ${agence.libelle}.`,
    });

    res.status(201).json({ utilisateur: newUser });
  } catch {
    res.status(409).json({ error: 'Cet identifiant ou email existe déjà.' });
  }
});

app.patch('/api/admin/utilisateurs/:id/toggle', requireAuth, requirePermission('ADMIN_UTILISATEURS'), (req: AuthenticatedRequest, res) => {
  const actor = req.currentUser!;
  const targetId = parsePositiveInt(req.params.id);
  if (!targetId || targetId === actor.id) {
    res.status(400).json({ error: 'Impossible de modifier son propre statut.' });
    return;
  }
  const target = getUserById(targetId);
  if (!target) {
    res.status(404).json({ error: 'Utilisateur introuvable.' });
    return;
  }
  if (!actor.permissions.includes('SCOPE_ALL_AGENCIES') && target.agenceId !== actor.agenceId) {
    res.status(403).json({ error: 'Hors périmètre agence.' });
    return;
  }
  const nextActive = target.actif ? 0 : 1;
  db.prepare('UPDATE utilisateurs SET actif = ? WHERE id = ?').run(nextActive, targetId);
  res.json({ actif: Boolean(nextActive) });
});

app.post('/api/admin/agences', requireAuth, requirePermission('ADMIN_AGENCES'), (req: AuthenticatedRequest, res) => {
  const actor = req.currentUser!;
  const body = req.body ?? {};
  const societeId = parsePositiveInt(body.societeId);
  const codeAgence = String(body.codeAgence || '').trim().toUpperCase();
  const libelle = String(body.libelle || '').trim();
  const ville = String(body.ville || '').trim();
  const adresse = String(body.adresse || '').trim();
  const telephone = String(body.telephone || '').trim();

  if (!societeId || !codeAgence || !libelle || !ville) {
    res.status(400).json({ error: 'Société, code agence, libellé et ville sont requis.' });
    return;
  }

  try {
    db.prepare(
      'INSERT INTO agences (societe_id, code_agence, libelle, ville, adresse, telephone, actif) VALUES (?, ?, ?, ?, ?, ?, 1)'
    ).run(societeId, codeAgence, libelle, ville, adresse, telephone);

    logOperation({
      utilisateurId: actor.id,
      utilisateurNom: actor.nomComplet,
      profilCode: actor.profilCode,
      agenceId: actor.agenceId,
      agenceLibelle: actor.agenceLibelle,
      module: 'Administration',
      action: 'CREATION_AGENCE',
      entiteType: 'AGENCE',
      entiteRef: codeAgence,
      details: `Nouvelle agence ${libelle} (${ville}).`,
    });
    res.status(201).json({ agences: listAgences() });
  } catch {
    res.status(409).json({ error: 'Ce code agence existe déjà.' });
  }
});

app.patch('/api/admin/profils/:id', requireAuth, requirePermission('ADMIN_PROFILS'), (req: AuthenticatedRequest, res) => {
  const actor = req.currentUser!;
  const profilId = parsePositiveInt(req.params.id);
  const permissions = req.body?.permissions;
  if (!profilId || !Array.isArray(permissions)) {
    res.status(400).json({ error: 'Profil et liste de permissions valides requis.' });
    return;
  }
  const existing = db.prepare('SELECT code, libelle FROM profils WHERE id = ?').get(profilId) as
    | { code: string; libelle: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Profil introuvable.' });
    return;
  }
  if (existing.code === 'ADMIN_SIEGE') {
    res.status(400).json({ error: 'Les permissions du profil Administrateur Siège sont protégées.' });
    return;
  }
  db.prepare('UPDATE profils SET permissions_json = ? WHERE id = ?').run(JSON.stringify(permissions as PermissionCode[]), profilId);
  logOperation({
    utilisateurId: actor.id,
    utilisateurNom: actor.nomComplet,
    profilCode: actor.profilCode,
    agenceId: actor.agenceId,
    agenceLibelle: actor.agenceLibelle,
    module: 'Administration',
    action: 'MAJ_MATRICE_RBAC',
    entiteType: 'PROFIL',
    entiteRef: existing.code,
    details: `Mise à jour des habilitations (${permissions.length} droits) pour ${existing.libelle}.`,
  });
  res.json({ profils: listProfils() });
});

app.patch('/api/admin/parametres', requireAuth, requirePermission('ADMIN_PARAMETRAGE'), (req: AuthenticatedRequest, res) => {
  const actor = req.currentUser!;
  const { cle, valeur } = req.body ?? {};
  if (typeof cle !== 'string' || typeof valeur !== 'string' || !cle.trim()) {
    res.status(400).json({ error: 'Clé et valeur de paramètre requises.' });
    return;
  }
  db.prepare("UPDATE parametres SET valeur = ?, updated_at = datetime('now') WHERE cle = ?").run(valeur.trim(), cle.trim());
  logOperation({
    utilisateurId: actor.id,
    utilisateurNom: actor.nomComplet,
    profilCode: actor.profilCode,
    agenceId: actor.agenceId,
    agenceLibelle: actor.agenceLibelle,
    module: 'Administration',
    action: 'MAJ_PARAMETRE',
    entiteType: 'PARAMETRE',
    entiteRef: cle,
    details: `Paramètre ${cle} mis à jour à '${valeur}'.`,
  });
  res.json({ parametres: listParametres() });
});

// ============================================================================
// EXPLORATEUR DES SOURCES GENEREES (SPRING BOOT ORACLE/H2 & ANGULAR 19)
// ============================================================================

const SPRING_ROOT = path.resolve(__dirname, 'spring-boot-oracle-h2');
const ANGULAR_ROOT = path.resolve(__dirname, 'angular-frontend');

function walkTree(baseDir: string, currentDir: string, stack: 'spring-boot' | 'angular'): ArchitectureTreeNode[] {
  if (!fs.existsSync(currentDir)) return [];
  const entries = fs.readdirSync(currentDir, { withFileTypes: true }).sort((a, b) => {
    if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return entries.map((entry) => {
    const abs = path.join(currentDir, entry.name);
    const rel = `${stack === 'spring-boot' ? 'spring-boot-oracle-h2' : 'angular-frontend'}/${path.relative(baseDir, abs).replace(/\\/g, '/')}`;
    if (entry.isDirectory()) {
      return {
        path: rel,
        name: entry.name,
        type: 'dir',
        stack,
        children: walkTree(baseDir, abs, stack),
      };
    }
    return {
      path: rel,
      name: entry.name,
      type: 'file',
      stack,
    };
  });
}

app.get('/api/architecture/tree', requireAuth, (_req, res) => {
  res.json({
    tree: [
      ...walkTree(SPRING_ROOT, SPRING_ROOT, 'spring-boot'),
      ...walkTree(ANGULAR_ROOT, ANGULAR_ROOT, 'angular'),
    ],
  });
});

app.get('/api/architecture/file', requireAuth, (req, res) => {
  const relPath = String(req.query.path || '');
  if (!relPath) {
    res.status(400).json({ error: 'Paramètre path requis.' });
    return;
  }
  const resolved = path.resolve(__dirname, relPath);
  const inSpring = resolved.startsWith(SPRING_ROOT + path.sep);
  const inAngular = resolved.startsWith(ANGULAR_ROOT + path.sep);
  if (!inSpring && !inAngular) {
    res.status(403).json({ error: 'Accès interdit hors répertoires générés.' });
    return;
  }
  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    res.status(404).json({ error: 'Fichier introuvable.' });
    return;
  }
  const content = fs.readFileSync(resolved, 'utf8');
  res.json({ path: relPath, content });
});

// ============================================================================
// LOT 8 — GESTIONNAIRE CENTRALISE D'ERREURS EXPRESS
// ============================================================================

app.use('/api', (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Erreur API Bancassurance V3:', err);
  res.status(400).json({
    error: err instanceof SyntaxError ? 'Corps JSON invalide.' : 'Une erreur technique est survenue.',
  });
});

// ============================================================================
// MONTAGE VITE DEV / PRODUCTION STATIC
// ============================================================================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bancassurance V3 server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
