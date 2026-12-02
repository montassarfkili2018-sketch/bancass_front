import React, { useEffect, useState } from 'react';
import { ArrowRight, FileCheck2, FilePlus2, Wallet } from 'lucide-react';
import type { DashboardMetrics, ProduitCode, Utilisateur } from '../types/bancassurance';
import {
  apiFetch,
  formatDateFr,
  formatDateTimeFr,
  formatMoney,
  PRODUIT_LABELS,
  STATUT_CONTRAT_LABELS,
} from '../lib/api';
import { PaginationControls, usePagination } from './PaginationControls';

interface DashboardViewProps {
  user: Utilisateur;
  selectedAgenceId: number | null;
  onNavigate: (section: string, product?: ProduitCode) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ user, selectedAgenceId, onNavigate }) => {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const contracts = metrics?.derniersContrats ?? [];
  const contractsPage = usePagination(contracts, (item) =>
    [item.numeroPolice, item.souscripteurNom, item.agenceCode, PRODUIT_LABELS[item.produitCode], item.statut].join(' ')
  );

  useEffect(() => {
    setLoading(true);
    setError(null);
    const qs = selectedAgenceId ? `?agenceId=${selectedAgenceId}` : '';
    apiFetch<DashboardMetrics>(`/api/dashboard${qs}`)
      .then(setMetrics)
      .catch((err) => setError(err instanceof Error ? err.message : 'Erreur de chargement'))
      .finally(() => setLoading(false));
  }, [selectedAgenceId]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-slate-200 rounded-lg animate-pulse" />
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
        {error || 'Impossible de charger les indicateurs.'}
      </div>
    );
  }

  const maxProduitMontant = Math.max(1, ...metrics.repartitionProduits.map((p) => p.montantTtc));

  return (
    <div className="space-y-6">
      {/* En-tête synthétique */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Tableau de bord</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {user.agenceLibelle} · {user.profilLibelle}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {user.permissions.includes('SOUSCRIPTION_CREATE') && (
            <button
              onClick={() => onNavigate('souscription', 'ASSISTANCE_VOYAGE')}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              Nouvelle souscription
            </button>
          )}
          {user.permissions.includes('FINANCE_ENCAISSEMENT') && (
            <button
              onClick={() => onNavigate('finance-encaissement')}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              Encaissement terme
            </button>
          )}
        </div>
      </div>

      {/* Bandeau KPI 4 colonnes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Portefeuille contrats</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
            {metrics.totalContrats}
          </p>
          <p className="text-xs text-slate-600 mt-1.5 tabular-nums">
            {metrics.contratsActifs} actifs · {metrics.contratsAttente} en attente · {metrics.contratsAnnules} annulés
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Primes TTC souscrites</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
            {formatMoney(metrics.primeTotaleTtc)}
          </p>
          <p className="text-xs text-slate-600 mt-1.5">Hors contrats annulés</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Total encaissé</p>
          <p className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums mt-2">
            {formatMoney(metrics.totalEncaisse)}
          </p>
          <p className="text-xs text-slate-600 mt-1.5 tabular-nums">
            Reste à recouvrer : {formatMoney(metrics.resteAEncaisser)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Pièces justificatives à vérifier</p>
          <p className="text-2xl font-semibold text-amber-700 font-mono tabular-nums mt-2">
            {metrics.piecesEnAttente}
          </p>
          <button
            onClick={() => onNavigate('documents')}
            className="text-xs font-medium text-blue-700 hover:underline mt-1.5 inline-flex items-center gap-1 cursor-pointer"
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            Ouvrir la gestion documentaire
          </button>
        </div>
      </div>

      {/* Répartition par produit + Journal d'audit récent */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Production par produit</h2>
            <span className="text-xs text-slate-500">3 gammes actives</span>
          </div>
          <div className="space-y-4">
            {metrics.repartitionProduits.map((item) => {
              const pct = Math.round((item.montantTtc / maxProduitMontant) * 100);
              return (
                <div key={item.produitCode} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800">{item.libelle}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatMoney(item.montantTtc)}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded overflow-hidden">
                    <div className="h-full bg-blue-700" style={{ width: `${Math.max(4, pct)}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="tabular-nums">{item.count} contrat(s)</span>
                    {user.permissions.includes('SOUSCRIPTION_CREATE') && (
                      <button
                        onClick={() => onNavigate('souscription', item.produitCode)}
                        className="text-blue-700 hover:underline font-medium cursor-pointer"
                      >
                        Souscrire
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Dernières opérations tracées</h2>
            {user.permissions.includes('CONSULTATION_HISTORIQUE') && (
              <button
                onClick={() => onNavigate('consultation-historique')}
                className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Tout l’historique <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {metrics.dernieresOperations.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">Aucune opération enregistrée sur ce périmètre.</p>
            ) : (
              metrics.dernieresOperations.map((op) => (
                <div key={op.id} className="py-2.5 flex items-start justify-between gap-4 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-medium text-slate-900">
                      {op.module} · {op.action}{' '}
                      <span className="font-mono text-slate-600">{op.entiteRef}</span>
                    </p>
                    <p className="text-slate-600">{op.details}</p>
                  </div>
                  <div className="text-right text-slate-500 shrink-0 tabular-nums">
                    <p>{formatDateTimeFr(op.horodatage)}</p>
                    <p>{op.utilisateurNom}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Derniers contrats souscrits */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Contrats récents</h2>
          <button
            onClick={() => onNavigate('consultation-contrats')}
            className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            Recherche multicritère <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">N° Police</th>
                <th className="py-2.5 px-4">Produit</th>
                <th className="py-2.5 px-4">Souscripteur</th>
                <th className="py-2.5 px-4">Agence</th>
                <th className="py-2.5 px-4">Effet</th>
                <th className="py-2.5 px-4 text-right">Prime TTC</th>
                <th className="py-2.5 px-4 text-right">Encaissé</th>
                <th className="py-2.5 px-4">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contractsPage.pagedItems.map((c) => {
                const st = STATUT_CONTRAT_LABELS[c.statut];
                return (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-900">{c.numeroPolice}</td>
                    <td className="py-2.5 px-4 text-slate-700">{PRODUIT_LABELS[c.produitCode]}</td>
                    <td className="py-2.5 px-4 text-slate-900">{c.souscripteurNom}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{c.agenceCode}</td>
                    <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-600">
                      {formatDateFr(c.dateEffet)}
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
        <PaginationControls {...contractsPage} placeholder="Rechercher un contrat récent..." />
      </div>
    </div>
  );
};
