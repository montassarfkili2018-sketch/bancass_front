import React, { useEffect, useState } from 'react';
import {
  Building2,
  ChevronRight,
  FilePlus2,
  FileUp,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  Shield,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { Agence, Produit, ProduitCode, Societe, Utilisateur } from './types/bancassurance';
import { apiFetch, getAuthToken, setAuthToken } from './lib/api';
import { LoginScreen } from './components/LoginScreen';
import { DashboardView } from './components/DashboardView';
import { SouscriptionView } from './components/SouscriptionView';
import { DocumentsView } from './components/DocumentsView';
import { FinanceView } from './components/FinanceView';
import { ConsultationView } from './components/ConsultationView';
import { AdministrationView } from './components/AdministrationView';

type ActiveRoute =
  | 'dashboard'
  | 'souscription'
  | 'documents'
  | 'finance-encaissement'
  | 'finance-versement'
  | 'finance-annulation'
  | 'consultation-contrats'
  | 'consultation-reglements'
  | 'consultation-historique'
  | 'consultation-clients'
  | 'admin-utilisateurs'
  | 'admin-profils'
  | 'admin-agences'
  | 'admin-parametrage';

export default function App() {
  const [user, setUser] = useState<Utilisateur | null>(null);
  const [agences, setAgences] = useState<Agence[]>([]);
  const [, setSocietes] = useState<Societe[]>([]);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [selectedAgenceId, setSelectedAgenceId] = useState<number | null>(() => {
    const saved = window.localStorage.getItem('bancassurance.selectedAgenceId');
    if (!saved) return null;
    const parsed = Number(saved);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  });

  const [route, setRoute] = useState<ActiveRoute>('dashboard');
  const [souscriptionProduct, setSouscriptionProduct] = useState<ProduitCode>('ASSISTANCE_VOYAGE');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authRestoring, setAuthRestoring] = useState(Boolean(getAuthToken()));

  useEffect(() => {
    if (!getAuthToken()) {
      setAuthRestoring(false);
      return;
    }

    apiFetch<{
      user: Utilisateur;
      agences: Agence[];
      societes: Societe[];
      produits: Produit[];
    }>('/api/auth/me')
      .then((meta) => {
        setUser(meta.user);
        setAgences(meta.agences);
        setSocietes(meta.societes);
        setProduits(meta.produits);
        setSelectedAgenceId(
          meta.user.permissions.includes('SCOPE_ALL_AGENCIES')
            ? (() => {
                const saved = window.localStorage.getItem('bancassurance.selectedAgenceId');
                const parsed = saved ? Number(saved) : 0;
                return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
              })()
            : meta.user.agenceId
        );
      })
      .catch(() => {
        setAuthToken(null);
        setUser(null);
      })
      .finally(() => setAuthRestoring(false));
  }, []);

  async function handleAuthenticated(loggedInUser: Utilisateur) {
    setUser(loggedInUser);
    setSelectedAgenceId(
      loggedInUser.permissions.includes('SCOPE_ALL_AGENCIES')
        ? (() => {
            const saved = window.localStorage.getItem('bancassurance.selectedAgenceId');
            const parsed = saved ? Number(saved) : 0;
            return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
          })()
        : loggedInUser.agenceId
    );
    try {
      const meta = await apiFetch<{
        user: Utilisateur;
        agences: Agence[];
        societes: Societe[];
        produits: Produit[];
      }>('/api/auth/me');
      setUser(meta.user);
      setAgences(meta.agences);
      setSocietes(meta.societes);
      setProduits(meta.produits);
    } catch {
      // Fallback already authenticated
    }
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setRoute('dashboard');
  }

  function handleAgenceFilterChange(agencyId: number | null) {
    setSelectedAgenceId(agencyId);
    if (agencyId) {
      window.localStorage.setItem('bancassurance.selectedAgenceId', String(agencyId));
    } else {
      window.localStorage.removeItem('bancassurance.selectedAgenceId');
    }
  }

  function navigateTo(next: string, product?: ProduitCode) {
    if (product) {
      setSouscriptionProduct(product);
    }
    setRoute(next as ActiveRoute);
    setMobileMenuOpen(false);
  }

  if (authRestoring) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Restauration de la session…
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onAuthenticated={handleAuthenticated} />;
  }

  const hasPerm = (p: Utilisateur['permissions'][number]) => user.permissions.includes(p);
  const hasAllAgencies = hasPerm('SCOPE_ALL_AGENCIES');

  const breadcrumbMap: Record<ActiveRoute, string[]> = {
    dashboard: ['Tableau de bord'],
    souscription: ['Souscription & Contrats', souscriptionProduct.replace('_', ' ')],
    documents: ['Gestion documentaire', 'Envoi des pièces scannées'],
    'finance-encaissement': ['Gestion financière', 'Encaissement terme'],
    'finance-versement': ['Gestion financière', 'Versement libre'],
    'finance-annulation': ['Gestion financière', 'Annulation de contrat'],
    'consultation-contrats': ['Consultation', 'Recherche de contrats'],
    'consultation-reglements': ['Consultation', 'Situation des règlements'],
    'consultation-historique': ['Consultation', 'Historique des opérations'],
    'consultation-clients': ['Consultation', 'Clients & Référentiels'],
    'admin-utilisateurs': ['Administration', 'Utilisateurs'],
    'admin-profils': ['Administration', 'Profils'],
    'admin-agences': ['Administration', 'Agences'],
    'admin-parametrage': ['Administration', 'Paramétrage & Sources'],
  };

  const navItemClass = (active: boolean) =>
    `w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
      active
        ? 'bg-blue-700 text-white'
        : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
    }`;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100">
      <div className="px-5 py-4 border-b border-slate-800">
        <p className="text-base font-semibold tracking-tight text-white">Bancassurance V3</p>
        <p className="text-[11px] text-slate-400 mt-0.5">Version 3.9.4 · {user.societeNom}</p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div>
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className={navItemClass(route === 'dashboard')}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            Tableau de bord
          </button>
        </div>

        {hasPerm('SOUSCRIPTION_CREATE') && (
          <div className="space-y-1">
            <p className="px-3 text-[11px] font-medium text-slate-400">Souscription &amp; Contrats</p>
            <button
              type="button"
              onClick={() => navigateTo('souscription', 'ASSISTANCE_VOYAGE')}
              className={navItemClass(route === 'souscription' && souscriptionProduct === 'ASSISTANCE_VOYAGE')}
            >
              <FilePlus2 className="w-4 h-4 shrink-0" />
              Assistance de voyage
            </button>
            <button
              type="button"
              onClick={() => navigateTo('souscription', 'INCENDIE')}
              className={navItemClass(route === 'souscription' && souscriptionProduct === 'INCENDIE')}
            >
              <FilePlus2 className="w-4 h-4 shrink-0" />
              Incendie
            </button>
            <button
              type="button"
              onClick={() => navigateTo('souscription', 'UNIVERSITY_INVESTI')}
              className={navItemClass(route === 'souscription' && souscriptionProduct === 'UNIVERSITY_INVESTI')}
            >
              <FilePlus2 className="w-4 h-4 shrink-0" />
              UNIVERSITY INVESTI
            </button>
          </div>
        )}

        {(hasPerm('DOCUMENTS_UPLOAD') || hasPerm('DOCUMENTS_VALIDATE')) && (
          <div className="space-y-1">
            <p className="px-3 text-[11px] font-medium text-slate-400">Gestion documentaire</p>
            <button
              type="button"
              onClick={() => navigateTo('documents')}
              className={navItemClass(route === 'documents')}
            >
              <FileUp className="w-4 h-4 shrink-0" />
              Envoi des pièces scannées
            </button>
          </div>
        )}

        {(hasPerm('FINANCE_ENCAISSEMENT') ||
          hasPerm('FINANCE_VERSEMENT_LIBRE') ||
          hasPerm('FINANCE_ANNULATION')) && (
          <div className="space-y-1">
            <p className="px-3 text-[11px] font-medium text-slate-400">Gestion financière</p>
            {hasPerm('FINANCE_ENCAISSEMENT') && (
              <button
                type="button"
                onClick={() => navigateTo('finance-encaissement')}
                className={navItemClass(route === 'finance-encaissement')}
              >
                <Wallet className="w-4 h-4 shrink-0" />
                Encaissement terme
              </button>
            )}
            {hasPerm('FINANCE_VERSEMENT_LIBRE') && (
              <button
                type="button"
                onClick={() => navigateTo('finance-versement')}
                className={navItemClass(route === 'finance-versement')}
              >
                <Wallet className="w-4 h-4 shrink-0" />
                Versement libre
              </button>
            )}
            {hasPerm('FINANCE_ANNULATION') && (
              <button
                type="button"
                onClick={() => navigateTo('finance-annulation')}
                className={navItemClass(route === 'finance-annulation')}
              >
                <Wallet className="w-4 h-4 shrink-0" />
                Annulation de contrat
              </button>
            )}
          </div>
        )}

        <div className="space-y-1">
          <p className="px-3 text-[11px] font-medium text-slate-400">Consultation</p>
          {hasPerm('CONSULTATION_CONTRATS') && (
            <button
              type="button"
              onClick={() => navigateTo('consultation-contrats')}
              className={navItemClass(route === 'consultation-contrats')}
            >
              <Search className="w-4 h-4 shrink-0" />
              Recherche de contrats
            </button>
          )}
          {hasPerm('CONSULTATION_REGLEMENTS') && (
            <button
              type="button"
              onClick={() => navigateTo('consultation-reglements')}
              className={navItemClass(route === 'consultation-reglements')}
            >
              <Wallet className="w-4 h-4 shrink-0" />
              Situation des règlements
            </button>
          )}
          {hasPerm('CONSULTATION_HISTORIQUE') && (
            <button
              type="button"
              onClick={() => navigateTo('consultation-historique')}
              className={navItemClass(route === 'consultation-historique')}
            >
              <History className="w-4 h-4 shrink-0" />
              Historique des opérations
            </button>
          )}
          {hasPerm('CONSULTATION_CONTRATS') && (
            <button
              type="button"
              onClick={() => navigateTo('consultation-clients')}
              className={navItemClass(route === 'consultation-clients')}
            >
              <Users className="w-4 h-4 shrink-0" />
              Clients &amp; Référentiels
            </button>
          )}
        </div>

        {(hasPerm('ADMIN_UTILISATEURS') ||
          hasPerm('ADMIN_PROFILS') ||
          hasPerm('ADMIN_AGENCES') ||
          hasPerm('ADMIN_PARAMETRAGE')) && (
          <div className="space-y-1">
            <p className="px-3 text-[11px] font-medium text-slate-400">Administration</p>
            {hasPerm('ADMIN_UTILISATEURS') && (
              <button
                type="button"
                onClick={() => navigateTo('admin-utilisateurs')}
                className={navItemClass(route === 'admin-utilisateurs')}
              >
                <Users className="w-4 h-4 shrink-0" />
                Utilisateurs
              </button>
            )}
            {hasPerm('ADMIN_PROFILS') && (
              <button
                type="button"
                onClick={() => navigateTo('admin-profils')}
                className={navItemClass(route === 'admin-profils')}
              >
                <Shield className="w-4 h-4 shrink-0" />
                Profils
              </button>
            )}
            {hasPerm('ADMIN_AGENCES') && (
              <button
                type="button"
                onClick={() => navigateTo('admin-agences')}
                className={navItemClass(route === 'admin-agences')}
              >
                <Building2 className="w-4 h-4 shrink-0" />
                Agences
              </button>
            )}
            {hasPerm('ADMIN_PARAMETRAGE') && (
              <button
                type="button"
                onClick={() => navigateTo('admin-parametrage')}
                className={navItemClass(route === 'admin-parametrage')}
              >
                <Settings className="w-4 h-4 shrink-0" />
                Paramétrage &amp; Sources
              </button>
            )}
          </div>
        )}
      </nav>

      <div className="p-4 border-t border-slate-800 text-xs">
        <p className="font-medium text-white truncate">{user.nomComplet}</p>
        <p className="text-slate-400 truncate mt-0.5">{user.profilLibelle}</p>
        <p className="text-slate-500 font-mono text-[11px] mt-0.5">{user.agenceCode}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800">{sidebarContent}</aside>

      {/* Sidebar Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          >
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="m-3 p-2 bg-white rounded-md text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Workspace Principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract (3 zones) */}
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-700 hover:bg-slate-100 rounded"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
              <span className="font-semibold text-slate-900 whitespace-nowrap">Bancassurance V3</span>
              {breadcrumbMap[route].map((part) => (
                <React.Fragment key={part}>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="text-slate-700 truncate">{part}</span>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {hasAllAgencies ? (
              <select
                value={selectedAgenceId ?? ''}
                onChange={(e) => handleAgenceFilterChange(e.target.value ? Number(e.target.value) : null)}
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-800 max-w-[210px]"
                aria-label="Filtrer par agence"
              >
                <option value="">Toutes les agences (Vue Siège)</option>
                {agences.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.codeAgence} — {a.libelle}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs text-slate-600 whitespace-nowrap">
                {user.agenceCode} · {user.agenceLibelle}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Déconnexion
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {route === 'dashboard' && (
            <DashboardView
              user={user}
              selectedAgenceId={selectedAgenceId}
              onNavigate={navigateTo}
            />
          )}

          {route === 'souscription' && (
            <SouscriptionView
              key={souscriptionProduct}
              user={user}
              initialProduct={souscriptionProduct}
              produits={produits}
              agences={agences}
              selectedAgenceId={selectedAgenceId}
              onCreated={() => {}}
            />
          )}

          {route === 'documents' && (
            <DocumentsView user={user} selectedAgenceId={selectedAgenceId} />
          )}

          {route.startsWith('finance-') && (
            <FinanceView
              user={user}
              selectedAgenceId={selectedAgenceId}
              initialTab={
                route === 'finance-versement'
                  ? 'versement'
                  : route === 'finance-annulation'
                    ? 'annulation'
                    : 'encaissement'
              }
            />
          )}

          {route.startsWith('consultation-') && (
            <ConsultationView
              user={user}
              selectedAgenceId={selectedAgenceId}
              initialTab={
                route === 'consultation-reglements'
                  ? 'reglements'
                  : route === 'consultation-historique'
                    ? 'historique'
                    : route === 'consultation-clients'
                      ? 'clients'
                      : 'contrats'
              }
            />
          )}

          {route.startsWith('admin-') && (
            <AdministrationView
              user={user}
              initialTab={
                route === 'admin-profils'
                  ? 'profils'
                  : route === 'admin-agences'
                    ? 'agences'
                    : route === 'admin-parametrage'
                      ? 'parametrage'
                      : 'utilisateurs'
              }
            />
          )}
        </main>
      </div>
    </div>
  );
}
