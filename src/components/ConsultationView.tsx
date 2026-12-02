import React, { useEffect, useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import type {
  ClientRecord,
  Contrat,
  Encaissement,
  HistoriqueOperation,
  ProduitCode,
  RefLocalite,
  RefProfession,
  RefTypeRue,
  StatutContrat,
  Utilisateur,
} from '../types/bancassurance';
import {
  apiFetch,
  formatDateFr,
  formatDateTimeFr,
  formatMoney,
  PRODUIT_LABELS,
  STATUT_CONTRAT_LABELS,
  TYPE_OPERATION_LABELS,
} from '../lib/api';
import { PaginationControls, usePagination } from './PaginationControls';

type ConsultationTab = 'contrats' | 'reglements' | 'historique' | 'clients';

interface ConsultationViewProps {
  user: Utilisateur;
  selectedAgenceId: number | null;
  initialTab: ConsultationTab;
}

export const ConsultationView: React.FC<ConsultationViewProps> = ({
  user,
  selectedAgenceId,
  initialTab,
}) => {
  const [tab, setTab] = useState<ConsultationTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Contrats
  const [q, setQ] = useState('');
  const [produitFilter, setProduitFilter] = useState<string>('');
  const [statutFilter, setStatutFilter] = useState<string>('');
  const [contrats, setContrats] = useState<Contrat[]>([]);
  const [detailContrat, setDetailContrat] = useState<Contrat | null>(null);

  // Règlements
  const [reglements, setReglements] = useState<Encaissement[]>([]);
  const [typeOpFilter, setTypeOpFilter] = useState<string>('');

  // Historique
  const [historique, setHistorique] = useState<HistoriqueOperation[]>([]);
  const [moduleFilter, setModuleFilter] = useState<string>('');

  // Clients & Référentiels (Lot 6)
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [clientQ, setClientQ] = useState('');
  const [professions, setProfessions] = useState<RefProfession[]>([]);
  const [typesRue, setTypesRue] = useState<RefTypeRue[]>([]);
  const [localites, setLocalites] = useState<RefLocalite[]>([]);
  const [cTypePiece, setCTypePiece] = useState<'CIN' | 'PASSEPORT' | 'RC'>('CIN');
  const [cNumPiece, setCNumPiece] = useState('');
  const [cNom, setCNom] = useState('');
  const [cTel, setCTel] = useState('');
  const [cProfession, setCProfession] = useState('CADRE_SUP');
  const [cTypeRue, setCTypeRue] = useState('BD');
  const [cAdresse, setCAdresse] = useState('');
  const [cCodePostal, setCCodePostal] = useState('20000');
  const [cVille, setCVille] = useState('Casablanca');

  const contratsPage = usePagination(contrats, (item) =>
    [item.numeroPolice, item.souscripteurNom, item.souscripteurCin, item.agenceCode, PRODUIT_LABELS[item.produitCode], item.statut].join(' ')
  );
  const reglementsPage = usePagination(reglements, (item) =>
    [item.numeroQuittance, item.numeroPolice, item.souscripteurNom, item.typeOperation, item.modePaiement, item.referenceBancaire].join(' ')
  );
  const historiquePage = usePagination(historique, (item) =>
    [item.horodatage, item.utilisateurNom, item.profilCode, item.agenceLibelle, item.module, item.action, item.entiteRef, item.details].join(' ')
  );
  const clientsPage = usePagination(clients, (item) =>
    [item.numeroPieceIdentite, item.nomComplet, item.telephone, item.email, item.professionCode, item.codePostal, item.ville, item.agenceLibelle].join(' ')
  );

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  async function fetchActiveTab() {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (selectedAgenceId) params.set('agenceId', String(selectedAgenceId));

    try {
      if (tab === 'contrats') {
        if (q.trim()) params.set('q', q.trim());
        if (produitFilter) params.set('produitCode', produitFilter);
        if (statutFilter) params.set('statut', statutFilter);
        const res = await apiFetch<{ contrats: Contrat[] }>(`/api/consultation/contrats?${params.toString()}`);
        setContrats(res.contrats);
      } else if (tab === 'reglements') {
        if (typeOpFilter) params.set('typeOperation', typeOpFilter);
        const res = await apiFetch<{ reglements: Encaissement[] }>(`/api/consultation/reglements?${params.toString()}`);
        setReglements(res.reglements);
      } else if (tab === 'clients') {
        if (clientQ.trim()) params.set('q', clientQ.trim());
        const [clRes, refRes] = await Promise.all([
          apiFetch<{ clients: ClientRecord[] }>(`/api/clients?${params.toString()}`),
          apiFetch<{ professions: RefProfession[]; typesRue: RefTypeRue[]; localites: RefLocalite[] }>('/api/referentiels'),
        ]);
        setClients(clRes.clients);
        setProfessions(refRes.professions);
        setTypesRue(refRes.typesRue);
        setLocalites(refRes.localites);
      } else {
        if (moduleFilter) params.set('module', moduleFilter);
        const res = await apiFetch<{ historique: HistoriqueOperation[] }>(
          `/api/consultation/historique?${params.toString()}`
        );
        setHistorique(res.historique);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de consultation');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/clients', {
        method: 'POST',
        body: JSON.stringify({
          typePieceIdentite: cTypePiece,
          numeroPieceIdentite: cNumPiece,
          nomComplet: cNom,
          telephone: cTel,
          professionCode: cProfession,
          typeRueCode: cTypeRue,
          adresseLigne: cAdresse,
          codePostal: cCodePostal,
          ville: cVille,
        }),
      });
      setCNumPiece('');
      setCNom('');
      setCTel('');
      setCAdresse('');
      await fetchActiveTab();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur création fiche client');
    }
  }

  useEffect(() => {
    fetchActiveTab();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, selectedAgenceId, produitFilter, statutFilter, typeOpFilter, moduleFilter]);

  function exportReglementsCsv() {
    const header = ['Quittance', 'Police', 'Souscripteur', 'Operation', 'Mode', 'Montant_TND', 'Date_Valeur', 'Reference'];
    const lines = reglements.map((r) => [
      r.numeroQuittance,
      r.numeroPolice || '',
      `"${(r.souscripteurNom || '').replace(/"/g, '""')}"`,
      r.typeOperation,
      r.modePaiement,
      r.montant.toFixed(2),
      r.dateValeur,
      r.referenceBancaire,
    ]);
    const csv = [header.join(';'), ...lines.map((l) => l.join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reglements_bancassurance_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Consultation &amp; Suivi</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Recherche multicritère, situation comptable des règlements et piste d’audit.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {user.permissions.includes('CONSULTATION_CONTRATS') && (
            <button
              type="button"
              onClick={() => setTab('contrats')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'contrats' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Recherche de contrats
            </button>
          )}
          {user.permissions.includes('CONSULTATION_REGLEMENTS') && (
            <button
              type="button"
              onClick={() => setTab('reglements')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'reglements' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Situation des règlements
            </button>
          )}
          {user.permissions.includes('CONSULTATION_HISTORIQUE') && (
            <button
              type="button"
              onClick={() => setTab('historique')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'historique' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Historique des opérations
            </button>
          )}
          {user.permissions.includes('CONSULTATION_CONTRATS') && (
            <button
              type="button"
              onClick={() => setTab('clients')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'clients' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Clients &amp; Référentiels
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">{error}</div>
      )}

      {/* RECHERCHE CONTRATS */}
      {tab === 'contrats' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchActiveTab();
            }}
            className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center gap-3"
          >
            <div className="flex-1 min-w-[220px] relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Rechercher par N° police, souscripteur ou CIN…"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
            <select
              value={produitFilter}
              onChange={(e) => setProduitFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Tous les produits</option>
              {(['ASSISTANCE_VOYAGE', 'INCENDIE', 'UNIVERSITY_INVESTI'] as ProduitCode[]).map((p) => (
                <option key={p} value={p}>
                  {PRODUIT_LABELS[p]}
                </option>
              ))}
            </select>
            <select
              value={statutFilter}
              onChange={(e) => setStatutFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Tous les statuts</option>
              {(['ACTIF', 'EN_ATTENTE_PAIEMENT', 'ANNULE', 'ECHU'] as StatutContrat[]).map((s) => (
                <option key={s} value={s}>
                  {STATUT_CONTRAT_LABELS[s].label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-md cursor-pointer"
            >
              Filtrer
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">Recherche en cours…</div>
            ) : contrats.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">Aucun contrat trouvé selon ces critères.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Police</th>
                      <th className="py-2.5 px-4">Produit</th>
                      <th className="py-2.5 px-4">Souscripteur</th>
                      <th className="py-2.5 px-4">Agence</th>
                      <th className="py-2.5 px-4">Validité</th>
                      <th className="py-2.5 px-4 text-right">Prime TTC</th>
                      <th className="py-2.5 px-4 text-right">Encaissé</th>
                      <th className="py-2.5 px-4">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {contratsPage.pagedItems.map((c) => {
                      const st = STATUT_CONTRAT_LABELS[c.statut];
                      return (
                        <tr
                          key={c.id}
                          onClick={() => setDetailContrat(c)}
                          className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                        >
                          <td className="py-2.5 px-4 font-mono text-xs font-semibold text-blue-700">
                            {c.numeroPolice}
                          </td>
                          <td className="py-2.5 px-4 text-slate-800">{PRODUIT_LABELS[c.produitCode]}</td>
                          <td className="py-2.5 px-4">
                            <p className="font-medium text-slate-900">{c.souscripteurNom}</p>
                            <p className="text-xs font-mono text-slate-500">{c.souscripteurCin}</p>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600">{c.agenceCode}</td>
                          <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-600">
                            {formatDateFr(c.dateEffet)} → {formatDateFr(c.dateEcheance)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                            {formatMoney(c.primeTtc)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                            {formatMoney(c.montantEncaisse)}
                          </td>
                          <td className={`py-2.5 px-4 text-xs font-medium ${st.colorClass}`}>{st.label}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <PaginationControls {...contratsPage} placeholder="Rechercher une police, un souscripteur, une agence..." />
          </div>
        </div>
      )}

      {/* SITUATION DES REGLEMENTS */}
      {tab === 'reglements' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <select
              value={typeOpFilter}
              onChange={(e) => setTypeOpFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Toutes les opérations financières</option>
              <option value="ENCAISSEMENT_TERME">Encaissement terme</option>
              <option value="VERSEMENT_LIBRE">Versement libre</option>
              <option value="REMBOURSEMENT_ANNULATION">Remboursement annulation</option>
            </select>

            <button
              type="button"
              onClick={exportReglementsCsv}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-medium rounded-md cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Exporter CSV
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">Chargement des règlements…</div>
            ) : reglements.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">Aucun règlement enregistré.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Quittance</th>
                      <th className="py-2.5 px-4">Police</th>
                      <th className="py-2.5 px-4">Opération</th>
                      <th className="py-2.5 px-4">Mode</th>
                      <th className="py-2.5 px-4">Référence</th>
                      <th className="py-2.5 px-4">Date valeur</th>
                      <th className="py-2.5 px-4 text-right">Montant</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reglementsPage.pagedItems.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono text-xs font-semibold text-slate-900">
                          {r.numeroQuittance}
                        </td>
                        <td className="py-2.5 px-4">
                          <p className="font-mono text-xs text-slate-800">{r.numeroPolice}</p>
                          <p className="text-xs text-slate-500">{r.souscripteurNom}</p>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-700">
                          {TYPE_OPERATION_LABELS[r.typeOperation]}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">{r.modePaiement}</td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{r.referenceBancaire}</td>
                        <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600">
                          {formatDateFr(r.dateValeur)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                            r.montant < 0 ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {formatMoney(r.montant)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <PaginationControls {...reglementsPage} placeholder="Rechercher une quittance, une police, un règlement..." />
          </div>
        </div>
      )}

      {/* HISTORIQUE DES OPERATIONS */}
      {tab === 'historique' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between">
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Tous les modules</option>
              <option value="Authentification">Authentification</option>
              <option value="Souscription">Souscription</option>
              <option value="Gestion documentaire">Gestion documentaire</option>
              <option value="Gestion financière">Gestion financière</option>
              <option value="Administration">Administration</option>
            </select>
            <span className="text-xs text-slate-500 tabular-nums">{historique.length} événement(s)</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Horodatage</th>
                    <th className="py-2.5 px-4">Opérateur</th>
                    <th className="py-2.5 px-4">Agence</th>
                    <th className="py-2.5 px-4">Module / Action</th>
                    <th className="py-2.5 px-4">Référence</th>
                    <th className="py-2.5 px-4">Détails</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historiquePage.pagedItems.map((op) => (
                    <tr key={op.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateTimeFr(op.horodatage)}
                      </td>
                      <td className="py-2.5 px-4 text-xs">
                        <p className="font-medium text-slate-900">{op.utilisateurNom}</p>
                        <p className="text-slate-500 font-mono">{op.profilCode}</p>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{op.agenceLibelle}</td>
                      <td className="py-2.5 px-4 text-xs">
                        <p className="font-medium text-slate-800">{op.module}</p>
                        <p className="font-mono text-slate-500">{op.action}</p>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-800">{op.entiteRef}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{op.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationControls {...historiquePage} placeholder="Rechercher opérateur, module, action, référence..." />
          </div>
        </div>
      )}

      {/* CLIENTS & REFERENTIELS (LOT 6) */}
      {tab === 'clients' && (
        <div className="space-y-4">
          {user.permissions.includes('SOUSCRIPTION_CREATE') && (
            <form
              onSubmit={handleCreateClient}
              className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Pièce &amp; Numéro</label>
                <div className="flex gap-1.5">
                  <select
                    value={cTypePiece}
                    onChange={(e) => setCTypePiece(e.target.value as 'CIN' | 'PASSEPORT' | 'RC')}
                    className="px-2 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="CIN">CIN</option>
                    <option value="PASSEPORT">Passeport</option>
                    <option value="RC">RC</option>
                  </select>
                  <input
                    type="text"
                    required
                    value={cNumPiece}
                    onChange={(e) => setCNumPiece(e.target.value)}
                    placeholder="BK44120"
                    className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nom complet</label>
                <input
                  type="text"
                  required
                  value={cNom}
                  onChange={(e) => setCNom(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Téléphone</label>
                <input
                  type="text"
                  required
                  value={cTel}
                  onChange={(e) => setCTel(e.target.value)}
                  placeholder="+212 6 00 00 00 00"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Profession</label>
                <select
                  value={cProfession}
                  onChange={(e) => setCProfession(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  {professions.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.libelle}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Localité / CP (5 ch.)</label>
                <div className="flex gap-1.5">
                  <select
                    value={cTypeRue}
                    onChange={(e) => setCTypeRue(e.target.value)}
                    className="px-2 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    {typesRue.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.libelle}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    pattern="^[0-9]{5}$"
                    value={cCodePostal}
                    onChange={(e) => {
                      const cp = e.target.value;
                      setCCodePostal(cp);
                      const found = localites.find((l) => l.codePostal === cp);
                      if (found) setCVille(found.ville);
                    }}
                    placeholder="20000"
                    className="w-20 px-2 py-2 text-xs font-mono border border-slate-300 rounded-md"
                  />
                  <input
                    type="text"
                    required
                    value={cVille}
                    onChange={(e) => setCVille(e.target.value)}
                    placeholder="Ville"
                    className="w-full px-2 py-2 text-xs border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium rounded-md cursor-pointer"
              >
                Enregistrer client
              </button>
            </form>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchActiveTab();
            }}
            className="bg-white border border-slate-200 rounded-lg p-3 flex items-center gap-3"
          >
            <input
              type="text"
              value={clientQ}
              onChange={(e) => setClientQ(e.target.value)}
              placeholder="Rechercher un client par nom, pièce d’identité ou ville…"
              className="flex-1 px-3 py-1.5 text-sm border border-slate-300 rounded-md"
            />
            <button
              type="submit"
              className="px-4 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-md cursor-pointer"
            >
              Rechercher
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Pièce d’identité</th>
                  <th className="py-2.5 px-4">Nom complet</th>
                  <th className="py-2.5 px-4">Téléphone / Email</th>
                  <th className="py-2.5 px-4">Profession</th>
                  <th className="py-2.5 px-4">Localisation</th>
                  <th className="py-2.5 px-4">Agence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clientsPage.pagedItems.map((cl) => (
                  <tr key={cl.id}>
                    <td className="py-2.5 px-4 font-mono text-xs font-semibold text-slate-900">
                      {cl.typePieceIdentite} · {cl.numeroPieceIdentite}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{cl.nomComplet}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">
                      <p>{cl.telephone}</p>
                      <p className="text-slate-400">{cl.email}</p>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700">{cl.professionCode || '—'}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-700">
                      <span className="font-mono">{cl.codePostal}</span> {cl.ville}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{cl.agenceLibelle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <PaginationControls {...clientsPage} placeholder="Rechercher un client, pièce, ville..." />
          </div>
        </div>
      )}

      {/* Modal détail contrat */}
      {detailContrat && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 font-mono">{detailContrat.numeroPolice}</h3>
                <p className="text-xs text-slate-500">
                  {PRODUIT_LABELS[detailContrat.produitCode]} · {detailContrat.agenceLibelle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailContrat(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-500">Souscripteur</p>
                  <p className="font-medium text-slate-900">{detailContrat.souscripteurNom}</p>
                  <p className="text-xs font-mono text-slate-600">CIN/RC : {detailContrat.souscripteurCin}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Domiciliation RIB</p>
                  <p className="font-mono text-xs text-slate-900">{detailContrat.ribBancaire}</p>
                  <p className="text-xs text-slate-600">{detailContrat.souscripteurTel}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Capital assuré</p>
                  <p className="font-mono tabular-nums font-medium text-slate-900">
                    {formatMoney(detailContrat.capitalAssure)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Prime TTC / Encaissé</p>
                  <p className="font-mono tabular-nums font-medium text-slate-900">
                    {formatMoney(detailContrat.primeTtc)} / {formatMoney(detailContrat.montantEncaisse)}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <p className="text-xs font-medium text-slate-700 mb-2">Paramètres spécifiques du risque</p>
                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded border border-slate-200">
                  {Object.entries(detailContrat.details || {}).map(([k, v]) => (
                    <div key={k}>
                      <span className="text-slate-500">{k} : </span>
                      <span className="font-medium text-slate-900">{String(v)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {detailContrat.motifAnnulation && (
                <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800">
                  Annulé le {formatDateFr(detailContrat.dateAnnulation)} — Motif : {detailContrat.motifAnnulation}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
