import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { Agence, Contrat, ModePaiement, Produit, ProduitCode, Utilisateur } from '../types/bancassurance';
import { apiFetch, formatMoney, PRODUIT_LABELS } from '../lib/api';

interface SouscriptionViewProps {
  user: Utilisateur;
  initialProduct: ProduitCode;
  produits: Produit[];
  agences: Agence[];
  selectedAgenceId: number | null;
  onCreated: (contrat: Contrat) => void;
}

export const SouscriptionView: React.FC<SouscriptionViewProps> = ({
  user,
  initialProduct,
  produits,
  agences,
  selectedAgenceId,
  onCreated,
}) => {
  const [produitCode, setProduitCode] = useState<ProduitCode>(initialProduct);
  const [souscripteurNom, setSouscripteurNom] = useState('');
  const [souscripteurCin, setSouscripteurCin] = useState('');
  const [souscripteurTel, setSouscripteurTel] = useState('');
  const [souscripteurEmail, setSouscripteurEmail] = useState('');
  const [ribBancaire, setRibBancaire] = useState('011780000012345678901234');
  const [dateEffet, setDateEffet] = useState('2026-12-01');
  const [dateEcheance, setDateEcheance] = useState('2027-11-30');
  const [capitalAssure, setCapitalAssure] = useState(200000);
  const [agenceId, setAgenceId] = useState<number>(user.agenceId);
  const [encaisserImmediatement, setEncaisserImmediatement] = useState(true);
  const [modePaiement, setModePaiement] = useState<ModePaiement>('PRELEVEMENT_COMPTE');

  // Champs spécifiques par produit
  const [zoneCouverture, setZoneCouverture] = useState('Espace Schengen & Monde');
  const [dureeJours, setDureeJours] = useState(60);
  const [passeport, setPasseport] = useState('');
  const [formuleVoyage, setFormuleVoyage] = useState('Confort Plus');

  const [adresseRisque, setAdresseRisque] = useState('');
  const [natureBien, setNatureBien] = useState('Local professionnel');
  const [superficieM2, setSuperficieM2] = useState(140);
  const [classeProtection, setClasseProtection] = useState('Détection incendie + Extincteurs');

  const [beneficiaireNom, setBeneficiaireNom] = useState('');
  const [ageBeneficiaire, setAgeBeneficiaire] = useState(10);
  const [dureeEpargneAns, setDureeEpargneAns] = useState(8);
  const [periodicite, setPeriodicite] = useState('Mensuelle');
  const [versementInitial, setVersementInitial] = useState(5000);

  useEffect(() => {
    if (selectedAgenceId && user.permissions.includes('SCOPE_ALL_AGENCIES')) {
      setAgenceId(selectedAgenceId);
    }
  }, [selectedAgenceId, user.permissions]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdContrat, setCreatedContrat] = useState<Contrat | null>(null);

  const produitMeta = useMemo(
    () => produits.find((p) => p.code === produitCode),
    [produits, produitCode]
  );

  const simulation = useMemo(() => {
    let primeNette = 0;
    if (produitCode === 'ASSISTANCE_VOYAGE') {
      const coef = zoneCouverture === 'Espace Schengen & Monde' ? 1.35 : 1.0;
      primeNette = Number((280 + Math.max(7, dureeJours) * 4.5 * coef + capitalAssure * 0.0008).toFixed(2));
    } else if (produitCode === 'INCENDIE') {
      const taux = natureBien === 'Entrepôt commercial' ? 0.0022 : 0.0014;
      primeNette = Number((capitalAssure * taux).toFixed(2));
    } else {
      primeNette = Number(Math.max(1000, versementInitial).toFixed(2));
    }
    const tauxTaxe = produitMeta?.tauxTaxe ?? 0.14;
    const fraisDossier = produitMeta?.fraisDossier ?? 50;
    const taxes = Number((primeNette * tauxTaxe).toFixed(2));
    const primeTtc = Number((primeNette + taxes + fraisDossier).toFixed(2));
    return { primeNette, taxes, fraisDossier, primeTtc };
  }, [produitCode, zoneCouverture, dureeJours, capitalAssure, natureBien, versementInitial, produitMeta]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const details =
      produitCode === 'ASSISTANCE_VOYAGE'
        ? { zoneCouverture, dureeJours, passeport, formule: formuleVoyage }
        : produitCode === 'INCENDIE'
          ? { adresseRisque, natureBien, superficieM2, classeProtection }
          : { beneficiaireNom, ageBeneficiaire, dureeEpargneAns, periodicite, versementInitial };

    try {
      const res = await apiFetch<{ contrat: Contrat }>('/api/contrats/souscription', {
        method: 'POST',
        body: JSON.stringify({
          produitCode,
          souscripteurNom,
          souscripteurCin,
          souscripteurTel,
          souscripteurEmail,
          ribBancaire,
          dateEffet,
          dateEcheance,
          capitalAssure,
          details,
          agenceId,
          encaisserImmediatement,
          modePaiement,
        }),
      });
      setCreatedContrat(res.contrat);
      onCreated(res.contrat);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la souscription');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Souscription — {PRODUIT_LABELS[produitCode]}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Émission d’une police d’assurance rattachée à l’agence et au compte bancaire du souscripteur.
          </p>
        </div>

        {/* Sélecteur segmenté de produit */}
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(['ASSISTANCE_VOYAGE', 'INCENDIE', 'UNIVERSITY_INVESTI'] as ProduitCode[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setProduitCode(code);
                setCreatedContrat(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                produitCode === code
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {PRODUIT_LABELS[code]}
            </button>
          ))}
        </div>
      </div>

      {createdContrat && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          <div className="text-sm text-emerald-900">
            <p className="font-semibold">
              Contrat enregistré : <span className="font-mono">{createdContrat.numeroPolice}</span>
            </p>
            <p className="text-xs mt-0.5 text-emerald-800">
              Souscripteur : {createdContrat.souscripteurNom} · Prime TTC :{' '}
              <span className="font-mono">{formatMoney(createdContrat.primeTtc)}</span> · Statut :{' '}
              {createdContrat.statut === 'ACTIF' ? 'Actif (encaissé)' : 'En attente de règlement'}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-200">
              1. Identification du souscripteur &amp; domiciliation bancaire
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nom complet / Raison sociale</label>
                <input
                  type="text"
                  required
                  value={souscripteurNom}
                  onChange={(e) => setSouscripteurNom(e.target.value)}
                  placeholder="ex. Rachid Tazi"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">CIN / Passeport / RC</label>
                <input
                  type="text"
                  required
                  value={souscripteurCin}
                  onChange={(e) => setSouscripteurCin(e.target.value)}
                  placeholder="ex. BJ452190"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Téléphone</label>
                <input
                  type="tel"
                  required
                  value={souscripteurTel}
                  onChange={(e) => setSouscripteurTel(e.target.value)}
                  placeholder="+212 6 00 00 00 00"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={souscripteurEmail}
                  onChange={(e) => setSouscripteurEmail(e.target.value)}
                  placeholder="client@exemple.ma"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">RIB Bancaire (24 chiffres)</label>
                <input
                  type="text"
                  required
                  value={ribBancaire}
                  onChange={(e) => setRibBancaire(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-slate-900 pb-2 border-b border-slate-200">
              2. Caractéristiques du contrat — {PRODUIT_LABELS[produitCode]}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Date d’effet</label>
                <input
                  type="date"
                  required
                  value={dateEffet}
                  onChange={(e) => setDateEffet(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Date d’échéance</label>
                <input
                  type="date"
                  required
                  value={dateEcheance}
                  onChange={(e) => setDateEcheance(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Capital assuré (TND)
                  {produitMeta && (
                    <span className="text-slate-400 font-normal ml-1">
                      ({produitMeta.capitalMin.toLocaleString('fr-FR')} –{' '}
                      {produitMeta.capitalMax.toLocaleString('fr-FR')})
                    </span>
                  )}
                </label>
                <input
                  type="number"
                  required
                  min={produitMeta?.capitalMin ?? 20000}
                  max={produitMeta?.capitalMax ?? 10000000}
                  value={capitalAssure}
                  onChange={(e) => setCapitalAssure(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Agence de rattachement</label>
                <select
                  value={agenceId}
                  disabled={!user.permissions.includes('SCOPE_ALL_AGENCIES')}
                  onChange={(e) => setAgenceId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white disabled:bg-slate-100"
                >
                  {agences.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.codeAgence} — {a.libelle}
                    </option>
                  ))}
                </select>
              </div>

              {produitCode === 'ASSISTANCE_VOYAGE' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Zone de couverture</label>
                    <select
                      value={zoneCouverture}
                      onChange={(e) => setZoneCouverture(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    >
                      <option value="Europe">Europe / Bassin Méditerranéen</option>
                      <option value="Espace Schengen & Monde">Espace Schengen &amp; Monde</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Durée du séjour (jours)</label>
                    <input
                      type="number"
                      min={7}
                      max={365}
                      value={dureeJours}
                      onChange={(e) => setDureeJours(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Numéro de passeport</label>
                    <input
                      type="text"
                      value={passeport}
                      onChange={(e) => setPasseport(e.target.value)}
                      placeholder="ex. P9910283"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Formule</label>
                    <select
                      value={formuleVoyage}
                      onChange={(e) => setFormuleVoyage(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    >
                      <option value="Essentielle">Essentielle</option>
                      <option value="Confort Plus">Confort Plus</option>
                      <option value="Excellence Internationale">Excellence Internationale</option>
                    </select>
                  </div>
                </>
              )}

              {produitCode === 'INCENDIE' && (
                <>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Adresse du risque assuré</label>
                    <input
                      type="text"
                      required
                      value={adresseRisque}
                      onChange={(e) => setAdresseRisque(e.target.value)}
                      placeholder="ex. 14 Zone Industrielle Sapino, Nouaceur"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nature du bien</label>
                    <select
                      value={natureBien}
                      onChange={(e) => setNatureBien(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    >
                      <option value="Habitation principale">Habitation principale</option>
                      <option value="Local professionnel">Local professionnel</option>
                      <option value="Entrepôt commercial">Entrepôt commercial</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Superficie (m²)</label>
                    <input
                      type="number"
                      min={20}
                      value={superficieM2}
                      onChange={(e) => setSuperficieM2(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Moyens de prévention</label>
                    <input
                      type="text"
                      value={classeProtection}
                      onChange={(e) => setClasseProtection(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                </>
              )}

              {produitCode === 'UNIVERSITY_INVESTI' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nom de l’étudiant bénéficiaire</label>
                    <input
                      type="text"
                      required
                      value={beneficiaireNom}
                      onChange={(e) => setBeneficiaireNom(e.target.value)}
                      placeholder="ex. Lina Mansouri"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Âge du bénéficiaire</label>
                    <input
                      type="number"
                      min={0}
                      max={22}
                      value={ageBeneficiaire}
                      onChange={(e) => setAgeBeneficiaire(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Durée d’épargne (années)</label>
                    <input
                      type="number"
                      min={3}
                      max={20}
                      value={dureeEpargneAns}
                      onChange={(e) => setDureeEpargneAns(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Versement initial (TND)</label>
                    <input
                      type="number"
                      min={1000}
                      step={500}
                      value={versementInitial}
                      onChange={(e) => setVersementInitial(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Périodicité</label>
                    <select
                      value={periodicite}
                      onChange={(e) => setPeriodicite(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    >
                      <option value="Mensuelle">Mensuelle</option>
                      <option value="Trimestrielle">Trimestrielle</option>
                      <option value="Annuelle">Annuelle</option>
                    </select>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Panneau tarification & validation droite */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900">Décompte tarifaire</h2>

          <div className="space-y-2.5 text-sm border-b border-slate-200 pb-4">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Prime nette</span>
              <span className="font-mono tabular-nums text-slate-900">{formatMoney(simulation.primeNette)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">
                Taxes ({((produitMeta?.tauxTaxe ?? 0.14) * 100).toFixed(0)} %)
              </span>
              <span className="font-mono tabular-nums text-slate-900">{formatMoney(simulation.taxes)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Frais de dossier</span>
              <span className="font-mono tabular-nums text-slate-900">{formatMoney(simulation.fraisDossier)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">Total Prime TTC</span>
            <span className="text-xl font-semibold font-mono tabular-nums text-blue-700">
              {formatMoney(simulation.primeTtc)}
            </span>
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={encaisserImmediatement}
                onChange={(e) => setEncaisserImmediatement(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
              />
              Encaisser immédiatement à la souscription
            </label>

            {encaisserImmediatement && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mode de règlement</label>
                <select
                  value={modePaiement}
                  onChange={(e) => setModePaiement(e.target.value as ModePaiement)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="PRELEVEMENT_COMPTE">Prélèvement sur compte bancaire</option>
                  <option value="ESPECES">Espèces (guichet)</option>
                  <option value="CHEQUE">Chèque bancaire</option>
                  <option value="VIREMENT">Virement</option>
                </select>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
          >
            {submitting ? 'Validation en cours…' : 'Valider et émettre la police'}
          </button>
        </div>
      </form>
    </div>
  );
};
