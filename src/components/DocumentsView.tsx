import React, { useEffect, useState } from 'react';
import { Check, Eye, FileUp, X } from 'lucide-react';
import type {
  Contrat,
  DocumentPiece,
  TypePieceDocument,
  Utilisateur,
} from '../types/bancassurance';
import {
  apiFetch,
  formatDateTimeFr,
  STATUT_DOC_LABELS,
  TYPE_PIECE_LABELS,
} from '../lib/api';
import { PaginationControls, usePagination } from './PaginationControls';

interface DocumentsViewProps {
  user: Utilisateur;
  selectedAgenceId: number | null;
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({ user, selectedAgenceId }) => {
  const [contrats, setContrats] = useState<Contrat[]>([]);
  const [documents, setDocuments] = useState<DocumentPiece[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [contratId, setContratId] = useState<number>(0);
  const [typePiece, setTypePiece] = useState<TypePieceDocument>('CIN');
  const [commentaire, setCommentaire] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    type: string;
    size: number;
    dataUrl: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentPiece | null>(null);

  const documentsPage = usePagination(documents, (item) =>
    [item.numeroPolice, item.souscripteurNom, item.typePiece, TYPE_PIECE_LABELS[item.typePiece], item.nomFichier, item.agenceLibelle, item.statutValidation].join(' ')
  );

  const qs = selectedAgenceId ? `?agenceId=${selectedAgenceId}` : '';

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [cRes, dRes] = await Promise.all([
        apiFetch<{ contrats: Contrat[] }>(`/api/consultation/contrats${qs}`),
        apiFetch<{ documents: DocumentPiece[] }>(`/api/documents${qs}`),
      ]);
      setContrats(cRes.contrats);
      setDocuments(dRes.documents);
      if (cRes.contrats.length > 0 && !contratId) {
        setContratId(cRes.contrats[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAgenceId]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError('La taille du fichier ne doit pas dépasser 4 Mo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSelectedFile({
          name: file.name,
          type: file.type || 'application/pdf',
          size: file.size,
          dataUrl: reader.result,
        });
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!contratId || !selectedFile) {
      setError('Veuillez sélectionner un contrat et un fichier numérisé (PDF, JPG ou PNG).');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      await apiFetch('/api/documents', {
        method: 'POST',
        body: JSON.stringify({
          contratId,
          typePiece,
          nomFichier: selectedFile.name,
          mimeType: selectedFile.type,
          tailleOctets: selectedFile.size,
          fichierDataUrl: selectedFile.dataUrl,
          commentaire,
        }),
      });
      setSelectedFile(null);
      setCommentaire('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du dépôt');
    } finally {
      setUploading(false);
    }
  }

  async function handleValidate(docId: number, statutValidation: 'VALIDE' | 'REJETE') {
    setError(null);
    try {
      await apiFetch(`/api/documents/${docId}/validation`, {
        method: 'PATCH',
        body: JSON.stringify({
          statutValidation,
          commentaire:
            statutValidation === 'VALIDE'
              ? 'Pièce vérifiée et conforme.'
              : 'Pièce illisible ou non conforme, merci de numériser à nouveau.',
        }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de validation');
    }
  }

  const canUpload = user.permissions.includes('DOCUMENTS_UPLOAD');
  const canValidate = user.permissions.includes('DOCUMENTS_VALIDATE');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Gestion documentaire · Envoi des pièces scannées</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Numérisation, rattachement aux polices d’assurance et contrôle de conformité des justificatifs.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">{error}</div>
      )}

      {canUpload && (
        <form
          onSubmit={handleUpload}
          className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">Contrat concerné</label>
            <select
              value={contratId}
              onChange={(e) => setContratId(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {contrats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.numeroPolice} — {c.souscripteurNom}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">Nature de la pièce</label>
            <select
              value={typePiece}
              onChange={(e) => setTypePiece(e.target.value as TypePieceDocument)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {Object.entries(TYPE_PIECE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">Fichier scanné (PDF, JPG, PNG)</label>
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={handleFileChange}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-300 file:text-xs file:font-medium file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
            >
              <FileUp className="w-4 h-4" />
              {uploading ? 'Envoi…' : 'Transmettre'}
            </button>
          </div>

          <div className="md:col-span-12">
            <input
              type="text"
              value={commentaire}
              onChange={(e) => setCommentaire(e.target.value)}
              placeholder="Observation guichet (optionnel) : ex. Original vérifié en agence"
              className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-md"
            />
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Pièces archivées ({documents.length})</h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Chargement des pièces…</div>
        ) : documents.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Aucune pièce justificative trouvée sur ce périmètre.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Police</th>
                  <th className="py-2.5 px-4">Type de pièce</th>
                  <th className="py-2.5 px-4">Fichier</th>
                  <th className="py-2.5 px-4">Agence</th>
                  <th className="py-2.5 px-4">Déposé le</th>
                  <th className="py-2.5 px-4">Statut</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documentsPage.pagedItems.map((doc) => {
                  const st = STATUT_DOC_LABELS[doc.statutValidation];
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <p className="font-mono text-xs font-medium text-slate-900">{doc.numeroPolice}</p>
                        <p className="text-xs text-slate-500">{doc.souscripteurNom}</p>
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium text-slate-800">
                        {TYPE_PIECE_LABELS[doc.typePiece]}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700">
                        <p className="truncate max-w-[200px]">{doc.nomFichier}</p>
                        <p className="text-slate-400 font-mono tabular-nums">
                          {Math.max(1, Math.round(doc.tailleOctets / 1024))} Ko
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">{doc.agenceLibelle}</td>
                      <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-600">
                        {formatDateTimeFr(doc.createdAt)}
                      </td>
                      <td className={`py-2.5 px-4 text-xs font-medium ${st.colorClass}`}>{st.label}</td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            title="Aperçu"
                            className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canValidate && doc.statutValidation !== 'VALIDE' && (
                            <button
                              type="button"
                              onClick={() => handleValidate(doc.id, 'VALIDE')}
                              title="Valider la pièce"
                              className="p-1.5 text-emerald-700 hover:bg-emerald-50 border border-emerald-200 rounded cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canValidate && doc.statutValidation !== 'REJETE' && (
                            <button
                              type="button"
                              onClick={() => handleValidate(doc.id, 'REJETE')}
                              title="Rejeter la pièce"
                              className="p-1.5 text-red-700 hover:bg-red-50 border border-red-200 rounded cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <PaginationControls {...documentsPage} placeholder="Rechercher police, client, fichier, agence..." />
      </div>

      {/* Modal aperçu pièce numérisée */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {TYPE_PIECE_LABELS[previewDoc.typePiece]} · {previewDoc.numeroPolice}
                </h3>
                <p className="text-xs text-slate-500">{previewDoc.nomFichier}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 bg-slate-50 flex flex-col items-center gap-3">
              {previewDoc.mimeType.startsWith('image/') ? (
                <img
                  src={previewDoc.fichierDataUrl}
                  alt={previewDoc.nomFichier}
                  className="max-h-96 object-contain border border-slate-200 bg-white rounded"
                />
              ) : (
                <div className="p-8 bg-white border border-slate-200 rounded text-center space-y-2">
                  <p className="text-sm font-medium text-slate-800">Document PDF archivé</p>
                  <a
                    href={previewDoc.fichierDataUrl}
                    download={previewDoc.nomFichier}
                    className="inline-block px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-md"
                  >
                    Télécharger le PDF
                  </a>
                </div>
              )}
              {previewDoc.commentaire && (
                <p className="text-xs text-slate-600">{previewDoc.commentaire}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
