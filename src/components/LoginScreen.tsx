import React, { useEffect, useState } from 'react';
import { Building2, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import type { Agence, Societe, Utilisateur } from '../types/bancassurance';
import { apiFetch, setAuthToken } from '../lib/api';

interface BootstrapStatus {
  needsAdminSetup: boolean;
  envPasscodeActive: boolean;
  societes: Societe[];
  agences: Agence[];
}

interface LoginScreenProps {
  onAuthenticated: (user: Utilisateur) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onAuthenticated }) => {
  const [status, setStatus] = useState<BootstrapStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login form
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');

  // First-run admin setup form
  const [nomComplet, setNomComplet] = useState('Administrateur Siège');
  const [email, setEmail] = useState('admin.siege@bap-banque.ma');
  const [setupUsername, setSetupUsername] = useState('admin');
  const [setupPassword, setSetupPassword] = useState('');
  const [seedOperators, setSeedOperators] = useState(true);
  const [operatorPassword, setOperatorPassword] = useState('');

  useEffect(() => {
    apiFetch<BootstrapStatus>('/api/auth/bootstrap-status')
      .then(setStatus)
      .catch((err) => setError(err instanceof Error ? err.message : 'Erreur serveur'))
      .finally(() => setLoadingStatus(false));
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: Utilisateur }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec de connexion');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBootstrap(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (seedOperators && operatorPassword.length < 6) {
      setError('Veuillez saisir un mot de passe (min 6 caractères) pour les comptes agences de test.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: Utilisateur }>('/api/auth/bootstrap-admin', {
        method: 'POST',
        body: JSON.stringify({
          nomComplet,
          email,
          username: setupUsername,
          password: setupPassword,
          seedSampleAgencyOperators: seedOperators,
          operatorSamplePassword: operatorPassword,
        }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur d’initialisation');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <div className="max-w-6xl w-full mx-auto px-6 py-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Panneau institutionnel gauche */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-blue-700 tracking-wide">
              Portail Métier Bancaire &amp; Assurance · Version 3.9.4
            </p>
            <h1 className="text-3xl lg:text-4xl font-semibold text-slate-900 tracking-tight text-balance">
              Bancassurance V3
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Plateforme centralisée de distribution et de gestion des contrats d’assurance en réseau bancaire,
              avec contrôle d’accès par profil RBAC, société et agence d’affectation.
            </p>
          </div>

          <div className="border border-slate-200 bg-white rounded-lg divide-y divide-slate-200">
            <div className="p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Habilitations RBAC &amp; Cloisonnement Agence</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Chaque session applique automatiquement le filtrage des dossiers selon l’agence et les droits du profil.
                </p>
              </div>
            </div>
            <div className="p-4 flex items-start gap-3">
              <Building2 className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Gamme Produits &amp; Gestion Financière</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Assistance de voyage · Incendie · UNIVERSITY INVESTI · Encaissements, versements libres et pièces scannées.
                </p>
              </div>
            </div>
            <div className="p-4 flex items-start gap-3">
              <UserCheck className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Architecture Cible Angular + Spring Boot + Oracle / H2</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Code source complet généré et consultable depuis le module Administration après connexion.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Panneau authentification droite */}
        <div className="lg:col-span-6">
          <div className="bg-white border border-slate-200 rounded-lg p-8 max-w-md mx-auto">
            {loadingStatus ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Vérification de l’état du référentiel…
              </div>
            ) : status?.needsAdminSetup ? (
              <form onSubmit={handleBootstrap} className="space-y-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Initialisation Administrateur Siège</h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Premier lancement détecté. Définissez le compte Administrateur Siège pour activer le portail.
                  </p>
                </div>

                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
                    {error}
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nom complet</label>
                    <input
                      type="text"
                      required
                      value={nomComplet}
                      onChange={(e) => setNomComplet(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Identifiant</label>
                      <input
                        type="text"
                        required
                        value={setupUsername}
                        onChange={(e) => setSetupUsername(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Email professionnel</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Mot de passe Administrateur (min. 8 caractères)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Saisissez votre mot de passe"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={seedOperators}
                        onChange={(e) => setSeedOperators(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                      />
                      <span>
                        Créer également 3 profils d’agence pour tester le RBAC (<span className="font-mono">chef.anfa</span>,{' '}
                        <span className="font-mono">charge.rabat</span>, <span className="font-mono">controleur.siege</span>)
                      </span>
                    </label>
                    {seedOperators && (
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={operatorPassword}
                        onChange={(e) => setOperatorPassword(e.target.value)}
                        placeholder="Mot de passe attribué à ces 3 opérateurs (min. 6 car.)"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
                >
                  {submitting ? 'Initialisation en cours…' : 'Activer et accéder au portail'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-5">
                <div className="flex items-center gap-2.5">
                  <Lock className="w-5 h-5 text-blue-700" />
                  <div>
                    <h2 className="text-xl font-semibold text-slate-900">Connexion au portail</h2>
                    <p className="text-xs text-slate-600">Authentification nominative par agence</p>
                  </div>
                </div>

                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
                    {error}
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Identifiant utilisateur</label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="ex. admin, chef.anfa, charge.rabat"
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Mot de passe</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
                >
                  {submitting ? 'Vérification…' : 'Se connecter'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>Bancassurance V3 · Version 3.9.4</span>
          <span>Accès sécurisé par profil, société et agence bancaire</span>
        </div>
      </footer>
    </div>
  );
};
