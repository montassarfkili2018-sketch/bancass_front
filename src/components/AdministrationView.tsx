import React, { useEffect, useState } from 'react';
import { Code2, Folder, FileCode2, Plus, Save } from 'lucide-react';
import type {
  Agence,
  ArchitectureTreeNode,
  Parametre,
  PermissionCode,
  Profil,
  Societe,
  Utilisateur,
} from '../types/bancassurance';
import { apiFetch, PERMISSION_LABELS } from '../lib/api';
import { PaginationControls, usePagination } from './PaginationControls';

type AdminTab = 'utilisateurs' | 'profils' | 'agences' | 'parametrage';

interface AdminOverviewResponse {
  utilisateurs: Utilisateur[];
  profils: Profil[];
  agences: Agence[];
  societes: Societe[];
  parametres: Parametre[];
}

interface AdministrationViewProps {
  user: Utilisateur;
  initialTab: AdminTab;
}

export const AdministrationView: React.FC<AdministrationViewProps> = ({ user, initialTab }) => {
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form nouvel utilisateur
  const [newNom, setNewNom] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newProfilId, setNewProfilId] = useState<number>(3);
  const [newAgenceId, setNewAgenceId] = useState<number>(user.agenceId);

  // Form nouvelle agence
  const [agSocieteId, setAgSocieteId] = useState<number>(1);
  const [agCode, setAgCode] = useState('');
  const [agLibelle, setAgLibelle] = useState('');
  const [agVille, setAgVille] = useState('');
  const [agAdresse, setAgAdresse] = useState('');
  const [agTel, setAgTel] = useState('');

  // Paramètres éditables
  const [paramEdits, setParamEdits] = useState<Record<string, string>>({});

  // Explorateur Angular + Spring Boot Oracle H2
  const [archTree, setArchTree] = useState<ArchitectureTreeNode[]>([]);
  const [selectedFilePath, setSelectedFilePath] = useState<string>('');
  const [selectedFileContent, setSelectedFileContent] = useState<string>('');

  const users = data?.utilisateurs ?? [];
  const agencies = data?.agences ?? [];
  const parameters = data?.parametres ?? [];
  const permissions = data?.profils ?? [];
  const usersPage = usePagination(users, (item) => [item.matricule, item.nomComplet, item.username, item.email, item.profilLibelle, item.agenceCode, item.agenceLibelle, item.societeNom].join(' '));
  const agenciesPage = usePagination(agencies, (item) => [item.codeAgence, item.libelle, item.societeNom, item.ville, item.telephone].join(' '));
  const parametersPage = usePagination(parameters, (item) => [item.cle, item.valeur, item.description].join(' '));
  const profilesPage = usePagination(data?.profils ?? [], (item) => [item.code, item.libelle].join(' '));
  const permissionsPage = usePagination(permissions, (item) => [item.code, item.libelle].join(' '));

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  async function loadOverview() {
    setLoading(true);
    setError(null);
    try {
      const [overview, treeRes] = await Promise.all([
        apiFetch<AdminOverviewResponse>('/api/admin/overview'),
        apiFetch<{ tree: ArchitectureTreeNode[] }>('/api/architecture/tree'),
      ]);
      setData(overview);
      setArchTree(treeRes.tree);
      const map: Record<string, string> = {};
      overview.parametres.forEach((p) => {
        map[p.cle] = p.valeur;
      });
      setParamEdits(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur chargement administration');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiFetch('/api/admin/utilisateurs', {
        method: 'POST',
        body: JSON.stringify({
          nomComplet: newNom,
          email: newEmail,
          username: newUsername,
          password: newPassword,
          profilId: newProfilId,
          agenceId: newAgenceId,
        }),
      });
      setNewNom('');
      setNewEmail('');
      setNewUsername('');
      setNewPassword('');
      setFeedback('Compte utilisateur créé et affecté à son agence.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur création utilisateur');
    }
  }

  async function handleToggleUser(id: number) {
    setError(null);
    try {
      await apiFetch(`/api/admin/utilisateurs/${id}/toggle`, { method: 'PATCH' });
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur modification statut');
    }
  }

  async function handleTogglePermission(profil: Profil, perm: PermissionCode) {
    if (profil.code === 'ADMIN_SIEGE') return;
    setError(null);
    setFeedback(null);
    const has = profil.permissions.includes(perm);
    const next = has ? profil.permissions.filter((p) => p !== perm) : [...profil.permissions, perm];
    try {
      await apiFetch(`/api/admin/profils/${profil.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ permissions: next }),
      });
      setFeedback(`Matrice RBAC mise à jour pour ${profil.libelle}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur mise à jour profil');
    }
  }

  async function handleCreateAgence(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiFetch('/api/admin/agences', {
        method: 'POST',
        body: JSON.stringify({
          societeId: agSocieteId,
          codeAgence: agCode,
          libelle: agLibelle,
          ville: agVille,
          adresse: agAdresse,
          telephone: agTel,
        }),
      });
      setAgCode('');
      setAgLibelle('');
      setAgVille('');
      setAgAdresse('');
      setAgTel('');
      setFeedback('Nouvelle agence bancaire enregistrée.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur création agence');
    }
  }

  async function handleSaveParam(cle: string) {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch('/api/admin/parametres', {
        method: 'PATCH',
        body: JSON.stringify({ cle, valeur: paramEdits[cle] ?? '' }),
      });
      setFeedback(`Paramètre ${cle} enregistré.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur sauvegarde paramètre');
    }
  }

  async function openArchitectureFile(filePath: string) {
    setSelectedFilePath(filePath);
    try {
      const res = await apiFetch<{ content: string }>(
        `/api/architecture/file?path=${encodeURIComponent(filePath)}`
      );
      setSelectedFileContent(res.content);
    } catch (err) {
      setSelectedFileContent(err instanceof Error ? err.message : 'Lecture impossible');
    }
  }

  function renderTreeNodes(nodes: ArchitectureTreeNode[], depth = 0): React.ReactNode {
    return nodes.map((node) => (
      <div key={node.path}>
        {node.type === 'dir' ? (
          <div className="py-1 text-xs font-medium text-slate-700 flex items-center gap-1.5" style={{ paddingLeft: `${depth * 12}px` }}>
            <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{node.name}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openArchitectureFile(node.path)}
            style={{ paddingLeft: `${depth * 12}px` }}
            className={`w-full text-left py-1 pr-2 text-xs font-mono flex items-center gap-1.5 rounded cursor-pointer ${
              selectedFilePath === node.path
                ? 'bg-blue-50 text-blue-700 font-medium'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{node.name}</span>
          </button>
        )}
        {node.children && renderTreeNodes(node.children, depth + 1)}
      </div>
    ));
  }

  const allPerms = Object.keys(PERMISSION_LABELS) as PermissionCode[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Administration &amp; Habilitations</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Gestion des utilisateurs, matrice RBAC, réseau d’agences et paramétrage technique.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {user.permissions.includes('ADMIN_UTILISATEURS') && (
            <button
              type="button"
              onClick={() => setTab('utilisateurs')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'utilisateurs' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Utilisateurs
            </button>
          )}
          {user.permissions.includes('ADMIN_PROFILS') && (
            <button
              type="button"
              onClick={() => setTab('profils')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'profils' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Profils
            </button>
          )}
          {user.permissions.includes('ADMIN_AGENCES') && (
            <button
              type="button"
              onClick={() => setTab('agences')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'agences' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Agences
            </button>
          )}
          {user.permissions.includes('ADMIN_PARAMETRAGE') && (
            <button
              type="button"
              onClick={() => setTab('parametrage')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'parametrage' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Paramétrage &amp; Sources
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800">{feedback}</div>
      )}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">{error}</div>
      )}

      {loading || !data ? (
        <div className="p-8 bg-white border border-slate-200 rounded-lg text-center text-sm text-slate-500">
          Chargement du référentiel…
        </div>
      ) : (
        <>
          {/* UTILISATEURS */}
          {tab === 'utilisateurs' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateUser}
                className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nom complet</label>
                  <input
                    type="text"
                    required
                    value={newNom}
                    onChange={(e) => setNewNom(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Identifiant</label>
                  <input
                    type="text"
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mot de passe</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Profil &amp; Agence</label>
                  <div className="flex gap-2">
                    <select
                      value={newProfilId}
                      onChange={(e) => setNewProfilId(Number(e.target.value))}
                      className="w-1/2 px-2 py-2 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      {data.profils
                        .filter((p) => user.permissions.includes('SCOPE_ALL_AGENCIES') || p.code !== 'ADMIN_SIEGE')
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.libelle}
                          </option>
                        ))}
                    </select>
                    <select
                      value={newAgenceId}
                      disabled={!user.permissions.includes('SCOPE_ALL_AGENCIES')}
                      onChange={(e) => setNewAgenceId(Number(e.target.value))}
                      className="w-1/2 px-2 py-2 text-xs border border-slate-300 rounded-md bg-white disabled:bg-slate-100"
                    >
                      {data.agences.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.codeAgence}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Matricule</th>
                      <th className="py-2.5 px-4">Nom / Identifiant</th>
                      <th className="py-2.5 px-4">Profil RBAC</th>
                      <th className="py-2.5 px-4">Société &amp; Agence</th>
                      <th className="py-2.5 px-4">État</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {usersPage.pagedItems.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{u.matricule}</td>
                        <td className="py-2.5 px-4">
                          <p className="font-medium text-slate-900">{u.nomComplet}</p>
                          <p className="text-xs font-mono text-slate-500">{u.username} · {u.email}</p>
                        </td>
                        <td className="py-2.5 px-4 text-xs font-medium text-slate-800">{u.profilLibelle}</td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">
                          <p>{u.agenceCode} — {u.agenceLibelle}</p>
                          <p className="text-slate-400">{u.societeNom}</p>
                        </td>
                        <td className={`py-2.5 px-4 text-xs font-medium ${u.actif ? 'text-emerald-700' : 'text-red-700'}`}>
                          {u.actif ? 'Actif' : 'Suspendu'}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {u.id !== user.id && (
                            <button
                              type="button"
                              onClick={() => handleToggleUser(u.id)}
                              className="px-3 py-1 text-xs border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                            >
                              {u.actif ? 'Suspendre' : 'Réactiver'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <PaginationControls {...usersPage} placeholder="Rechercher un utilisateur..." />
              </div>
            </div>
          )}

          {/* PROFILS RBAC */}
          {tab === 'profils' && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">Matrice des habilitations RBAC par profil</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-500">
                      <th className="py-2.5 px-4">Habilitation</th>
                      {data.profils.map((p) => (
                        <th key={p.id} className="py-2.5 px-4 text-center">
                          <p className="font-semibold text-slate-900">{p.libelle}</p>
                          <p className="font-mono text-[11px] text-slate-500">{p.code}</p>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {allPerms.map((perm) => (
                      <tr key={perm} className="hover:bg-slate-50/70">
                        <td className="py-2 px-4 font-medium text-slate-800">{PERMISSION_LABELS[perm]}</td>
                        {data.profils.map((p) => {
                          const checked = p.permissions.includes(perm);
                          return (
                            <td key={p.id} className="py-2 px-4 text-center">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={p.code === 'ADMIN_SIEGE'}
                                onChange={() => handleTogglePermission(p, perm)}
                                className="rounded border-slate-300 text-blue-700 focus:ring-blue-700 cursor-pointer disabled:cursor-not-allowed"
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* AGENCES & SOCIETES */}
          {tab === 'agences' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateAgence}
                className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-6 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Société / Banque</label>
                  <select
                    value={agSocieteId}
                    onChange={(e) => setAgSocieteId(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {data.societes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.raisonSociale}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Code agence</label>
                  <input
                    type="text"
                    required
                    value={agCode}
                    onChange={(e) => setAgCode(e.target.value)}
                    placeholder="AG-301"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Libellé</label>
                  <input
                    type="text"
                    required
                    value={agLibelle}
                    onChange={(e) => setAgLibelle(e.target.value)}
                    placeholder="Agence Tanger Centre"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ville</label>
                  <input
                    type="text"
                    required
                    value={agVille}
                    onChange={(e) => setAgVille(e.target.value)}
                    placeholder="Tanger"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Téléphone</label>
                  <input
                    type="text"
                    value={agTel}
                    onChange={(e) => setAgTel(e.target.value)}
                    placeholder="+212 539 00 00 00"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Créer agence
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Code</th>
                      <th className="py-2.5 px-4">Libellé agence</th>
                      <th className="py-2.5 px-4">Société / Banque</th>
                      <th className="py-2.5 px-4">Ville</th>
                      <th className="py-2.5 px-4">Téléphone</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {agenciesPage.pagedItems.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 px-4 font-mono text-xs font-semibold text-slate-900">{a.codeAgence}</td>
                        <td className="py-2.5 px-4 font-medium text-slate-800">{a.libelle}</td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">{a.societeNom}</td>
                        <td className="py-2.5 px-4 text-xs text-slate-700">{a.ville}</td>
                        <td className="py-2.5 px-4 text-xs font-mono text-slate-600">{a.telephone}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <PaginationControls {...agenciesPage} placeholder="Rechercher une agence, ville, société..." />
              </div>
            </div>
          )}

          {/* PARAMETRAGE + EXPLORATEUR ANGULAR / SPRING BOOT ORACLE H2 */}
          {tab === 'parametrage' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-slate-900">Paramètres généraux de l’application</h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {parametersPage.pagedItems.map((p) => (
                    <div key={p.cle} className="p-4 flex flex-wrap items-center justify-between gap-4">
                      <div className="space-y-0.5">
                        <p className="text-xs font-mono font-semibold text-slate-900">{p.cle}</p>
                        <p className="text-xs text-slate-500">{p.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={paramEdits[p.cle] ?? p.valeur}
                          onChange={(e) => setParamEdits((prev) => ({ ...prev, [p.cle]: e.target.value }))}
                          className="px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md w-44"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveParam(p.cle)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-md cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          Enregistrer
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <PaginationControls {...parametersPage} placeholder="Rechercher un paramètre..." />
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Feuille de route technique — Lots de correction (1 à 8)
                  </h2>
                  <span className="text-xs text-emerald-700 font-medium">8 lots livrés</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-500">
                        <th className="py-2 px-4">Lot</th>
                        <th className="py-2 px-4">Périmètre</th>
                        <th className="py-2 px-4">Composants clés</th>
                        <th className="py-2 px-4">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[
                        ['Lot 1', 'Sécurité & corrections critiques', 'SecurityConfiguration.java · AuthController.java · Docker · Oracle/H2', 'Livré'],
                        ['Lot 2', 'Sécurisation des API & DTO', 'UserController.java · EncaissementsController.java · UserCreateRequest · UserUpdateRequest', 'Livré'],
                        ['Lot 3', 'Fiabilisation produits d’assurance', 'MrhController · AssistanceVoyageController · AvenirJeunesseController · HayyaController · Devis', 'Livré'],
                        ['Lot 4', 'Encaissements & quittances', 'EncaissementsService · Quittance · IDEMPOTENCY_KEY · @Version', 'Livré'],
                        ['Lot 5', 'Utilisateurs & habilitations', 'UserService · UserProfileRepository · AgencyRepository · AuditService', 'Livré'],
                        ['Lot 6', 'Référentiels & données clients', 'ClientController · ReferentielController · Professions · Types de rue · Localités', 'Livré'],
                        ['Lot 7', 'Compatibilité Oracle & performances', 'schema-oracle-h2.sql · Séquences · @EntityGraph anti-N+1 · Pageable borné', 'Livré'],
                        ['Lot 8', 'Qualité, tests & industrialisation', 'GlobalExceptionHandler · EncaissementsServiceTest · OracleH2IntegrationTest · Dockerfile', 'Livré'],
                      ].map(([lot, scope, files, status]) => (
                        <tr key={lot}>
                          <td className="py-2 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">{lot}</td>
                          <td className="py-2 px-4 font-medium text-slate-800">{scope}</td>
                          <td className="py-2 px-4 font-mono text-slate-600">{files}</td>
                          <td className="py-2 px-4 font-medium text-emerald-700 whitespace-nowrap">{status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-blue-700" />
                    <h2 className="text-sm font-semibold text-slate-900">
                      Code source généré : Angular 19 + Spring Boot 3.4 + Oracle / H2
                    </h2>
                  </div>
                  <span className="text-xs text-slate-500">
                    Répertoires /spring-boot-oracle-h2 et /angular-frontend
                  </span>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[380px]">
                  <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 p-3 max-h-[440px] overflow-y-auto bg-slate-50/60">
                    {renderTreeNodes(archTree)}
                  </div>
                  <div className="lg:col-span-8 p-4 bg-slate-950 text-slate-100 overflow-x-auto max-h-[440px]">
                    {selectedFilePath ? (
                      <>
                        <p className="text-xs font-mono text-slate-400 mb-3 pb-2 border-b border-slate-800">
                          {selectedFilePath}
                        </p>
                        <pre className="text-xs font-mono leading-relaxed whitespace-pre">
                          {selectedFileContent}
                        </pre>
                      </>
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs text-slate-400">
                        Sélectionnez un fichier Java, SQL ou Angular dans l’arborescence pour inspecter son contenu.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
