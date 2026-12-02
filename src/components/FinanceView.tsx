import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { Contrat, ModePaiement, Utilisateur } from '../types/bancassurance';
import { apiFetch, formatMoney, PRODUIT_LABELS, STATUT_CONTRAT_LABELS } from '../lib/api';
import { PaginationControls, usePagination } from './PaginationControls';

type FinanceTab = 'encaissement' | 'versement' | 'annulation';

interface FinanceViewProps {
  user: Utilisateur;
  selectedAgenceId: number | null;
  initialTab: FinanceTab;
}

export const FinanceView: React.FC<FinanceViewProps> = ({ user, selectedAgenceId, initialTab }) => {
  const [tab, setTab] = useState<FinanceTab>(initialTab);
  const [contrats, setContrats] = useState<Contrat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [selectedContratId, setSelectedContratId] = useState<number>(0);
  const [modePaiement, setModePaiement] = useState<ModePaiement>('PRELEVEMENT_COMPTE');
  const [montant, setMontant] = useState<number>(0);
  const [referenceBancaire, setReferenceBancaire] = useState('');
  const [dateValeur, setDateValeur] = useState(new Date().toISOString().slice(0, 10));

  const [motifAnnulation, setMotifAnnulation] = useState('');
  const [rembourser, setRembourser] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setTab(initialTab);
    setFeedback(null);
    setError(null);
  }, [initialTab]);

  async function loadContrats() {
    setLoading(true);
    setError(null);
    try {
      const qs = selectedAgenceId ? `?agenceId=${selectedAgenceId}` : '';
      const res = await apiFetch<{ contrats: Contrat[] }>(`/api/consultation/contrats${qs}`);
      setContrats(res.contrats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur chargement contrats');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadContrats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAgenceId]);

  const filteredContrats = contrats.filter((c) => {
    if (tab === 'encaissement') return c.statut !== 'ANNULE';
    if (tab === 'versement') return c.statut !== 'ANNULE' && c.produitCode === 'UNIVERSITY_INVESTI';
    return c.statut !== 'ANNULE';
  });

  useEffect(() => {
    if (filteredContrats.length > 0) {
      const first = filteredContrats.find((c) => c.id === selectedContratId) || filteredContrats[0];
      setSelectedContratId(first.id);
      if (tab === 'encaissement') {
        const reste = Math.max(0, Number((first.primeTtc - first.montantEncaisse).toFixed(2)));
        setMontant(reste > 0 ? reste : first.primeTtc);
      } else if (tab === 'versement') {
        setMontant(1000);
      }
    } else {
      setSelectedContratId(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, contrats]);

  const activeContrat = filteredContrats.find((c) => c.id === selectedContratId) || null;
  const contratsPage = usePagination(filteredContrats, (item) =>
    [item.numeroPolice, item.souscripteurNom, item.agenceCode, PRODUIT_LABELS[item.produitCode], item.statut].join(' ')
  );

  async function handleEncaissement(e: React.FormEvent) {
    e.preventDefault();
    if (!activeContrat) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${activeContrat.id}-${Date.now()}`;
      const res = await apiFetch<{ numeroQuittance: string; nouveauMontantEncaisse: number }>(
        '/api/finance/encaissement',
        {
          method: 'POST',
          headers: { 'X-Idempotency-Key': idempotencyKey },
          body: JSON.stringify({
            contratId: activeContrat.id,
            typeOperation: tab === 'versement' ? 'VERSEMENT_LIBRE' : 'ENCAISSEMENT_TERME',
            modePaiement,
            montant,
            referenceBancaire,
            dateValeur,
          }),
        }
      );
      setFeedback(
        `Opération validée : Quittance ${res.numeroQuittance} émise (${formatMoney(montant)}). Nouveau cumul encaissé : ${formatMoney(res.nouveauMontantEncaisse)}.`
      );
      setReferenceBancaire('');
      await loadContrats();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur d’encaissement');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAnnulation(e: React.FormEvent) {
    e.preventDefault();
    if (!activeContrat) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      await apiFetch('/api/finance/annulation', {
        method: 'POST',
        body: JSON.stringify({
          contratId: activeContrat.id,
          motif: motifAnnulation,
          rembourser,
        }),
      });
      setFeedback(`Le contrat ${activeContrat.numeroPolice} a été annulé avec traçabilité comptable.`);
      setMotifAnnulation('');
      await loadContrats();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l’annulation');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Gestion financière</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Encaissement des primes à terme, versements libres épargne et annulations de contrats.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {user.permissions.includes('FINANCE_ENCAISSEMENT') && (
            <button
              type="button"
              onClick={() => setTab('encaissement')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'encaissement' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Encaissement terme
            </button>
          )}
          {user.permissions.includes('FINANCE_VERSEMENT_LIBRE') && (
            <button
              type="button"
              onClick={() => setTab('versement')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'versement' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Versement libre
            </button>
          )}
          {user.permissions.includes('FINANCE_ANNULATION') && (
            <button
              type="button"
              onClick={() => setTab('annulation')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'annulation' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Annulation de contrat
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
      )}

      {loading ? (
        <div className="p-8 bg-white border border-slate-200 rounded-lg text-center text-sm text-slate-500">
          Chargement des contrats éligibles…
        </div>
      ) : filteredContrats.length === 0 ? (
        <div className="p-8 bg-white border border-slate-200 rounded-lg text-center text-sm text-slate-500">
          {tab === 'versement'
            ? 'Aucun contrat épargne UNIVERSITY INVESTI actif sur ce périmètre agence.'
            : 'Aucun contrat disponible pour cette opération financière.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Liste sélection contrat */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <h2 className="text-xs font-semibold text-slate-700">
                Sélectionner une police ({filteredContrats.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
              {contratsPage.pagedItems.map((c) => {
                const selected = c.id === selectedContratId;
                const reste = Math.max(0, c.primeTtc - c.montantEncaisse);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedContratId(c.id);
                      if (tab === 'encaissement') {
                        setMontant(reste > 0 ? Number(reste.toFixed(2)) : c.primeTtc);
                      }
                    }}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      selected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900">{c.numeroPolice}</span>
                      <span className={`text-xs font-medium ${STATUT_CONTRAT_LABELS[c.statut].colorClass}`}>
                        {STATUT_CONTRAT_LABELS[c.statut].label}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-800 mt-1">{c.souscripteurNom}</p>
                    <div className="flex items-center justify-between text-xs text-slate-500 mt-1.5 tabular-nums">
                      <span>{PRODUIT_LABELS[c.produitCode]}</span>
                      <span>
                        Encaissé : {formatMoney(c.montantEncaisse)} / {formatMoney(c.primeTtc)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            <PaginationControls {...contratsPage} placeholder="Rechercher une police ou un souscripteur..." />
          </div>

          {/* Formulaire opération */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
            {activeContrat && tab !== 'annulation' && (
              <form onSubmit={handleEncaissement} className="space-y-5">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {tab === 'versement'
                      ? 'Versement libre exceptionnel (UNIVERSITY INVESTI)'
                      : 'Encaissement de prime à terme'}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Police <span className="font-mono">{activeContrat.numeroPolice}</span> · {activeContrat.souscripteurNom}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs">
                  <div>
                    <p className="text-slate-500">Prime TTC</p>
                    <p className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                      {formatMoney(activeContrat.primeTtc)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Déjà encaissé</p>
                    <p className="font-mono tabular-nums font-semibold text-emerald-700 mt-0.5">
                      {formatMoney(activeContrat.montantEncaisse)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Solde restant</p>
                    <p className="font-mono tabular-nums font-semibold text-amber-700 mt-0.5">
                      {formatMoney(Math.max(0, activeContrat.primeTtc - activeContrat.montantEncaisse))}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Montant à encaisser (TND)</label>
                    <input
                      type="number"
                      required
                      min={1}
                      step="0.001"
                      value={montant}
                      onChange={(e) => setMontant(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Mode de règlement</label>
                    <select
                      value={modePaiement}
                      onChange={(e) => setModePaiement(e.target.value as ModePaiement)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    >
                      <option value="PRELEVEMENT_COMPTE">Prélèvement sur compte</option>
                      <option value="ESPECES">Espèces</option>
                      <option value="CHEQUE">Chèque</option>
                      <option value="VIREMENT">Virement</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Référence bancaire / Bordereau</label>
                    <input
                      type="text"
                      required
                      value={referenceBancaire}
                      onChange={(e) => setReferenceBancaire(e.target.value)}
                      placeholder="ex. VIR-2026-88910"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Date de valeur</label>
                    <input
                      type="date"
                      required
                      value={dateValeur}
                      onChange={(e) => setDateValeur(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
                  >
                    {submitting ? 'Comptabilisation…' : 'Émettre la quittance'}
                  </button>
                </div>
              </form>
            )}

            {activeContrat && tab === 'annulation' && (
              <form onSubmit={handleAnnulation} className="space-y-5">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Annulation de contrat</h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Police <span className="font-mono">{activeContrat.numeroPolice}</span> · {activeContrat.souscripteurNom} ·
                      Encaissé : <span className="font-mono">{formatMoney(activeContrat.montantEncaisse)}</span>
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Motif réglementaire d’annulation (obligatoire)
                  </label>
                  <textarea
                    required
                    minLength={5}
                    rows={3}
                    value={motifAnnulation}
                    onChange={(e) => setMotifAnnulation(e.target.value)}
                    placeholder="ex. Rétractation client dans le délai légal / Double emploi de garantie"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>

                {activeContrat.montantEncaisse > 0 && (
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rembourser}
                      onChange={(e) => setRembourser(e.target.checked)}
                      className="rounded border-slate-300 text-red-700 focus:ring-red-700"
                    />
                    Générer automatiquement la quittance de remboursement ({formatMoney(activeContrat.montantEncaisse)})
                  </label>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 bg-red-700 hover:bg-red-800 disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
                  >
                    {submitting ? 'Traitement…' : 'Confirmer l’annulation du contrat'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
