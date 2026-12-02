import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';

export function usePagination<T>(
  items: T[],
  searchableText: (item: T) => string,
  initialPageSize = 10,
) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) return items;
    return items.filter((item) => searchableText(item).toLocaleLowerCase().includes(normalizedQuery));
  }, [items, query, searchableText]);

  const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize));

  useEffect(() => {
    setPage(1);
  }, [query, pageSize]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const start = (page - 1) * pageSize;
  const pagedItems = filteredItems.slice(start, start + pageSize);

  return {
    query,
    setQuery,
    page,
    setPage,
    pageSize,
    setPageSize,
    filteredItems,
    pagedItems,
    pageCount,
    start,
    total: filteredItems.length,
  };
}

interface PaginationControlsProps {
  query: string;
  setQuery: (query: string) => void;
  placeholder?: string;
  page: number;
  setPage: (page: number) => void;
  pageSize: number;
  setPageSize: (pageSize: number) => void;
  pageCount: number;
  total: number;
  start: number;
}

export const PaginationControls: React.FC<PaginationControlsProps> = ({
  query,
  setQuery,
  placeholder = 'Rechercher...',
  page,
  setPage,
  pageSize,
  setPageSize,
  pageCount,
  total,
  start,
}) => {
  const [draft, setDraft] = React.useState(query);

  useEffect(() => {
    setDraft(query);
  }, [query]);

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    setQuery(draft);
  }

  function clearSearch() {
    setDraft('');
    setQuery('');
  }

  return (
  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50/60">
    <form onSubmit={submitSearch} className="flex w-full md:max-w-lg gap-2">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="search"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={placeholder}
          className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
        />
      </div>
      <button
        type="submit"
        className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-md whitespace-nowrap cursor-pointer"
      >
        <Search className="w-3.5 h-3.5" />
        Rechercher
      </button>
      {query && (
        <button
          type="button"
          onClick={clearSearch}
          className="px-3 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer"
        >
          Effacer
        </button>
      )}
    </form>

    <div className="flex items-center justify-between md:justify-end gap-3 text-xs text-slate-600">
      <span className="whitespace-nowrap tabular-nums">
        {total === 0 ? '0 résultat' : `${start + 1}-${Math.min(start + pageSize, total)} sur ${total}`}
      </span>
      <select
        value={pageSize}
        onChange={(event) => setPageSize(Number(event.target.value))}
        className="px-2 py-1.5 border border-slate-300 rounded-md bg-white"
        aria-label="Nombre de lignes par page"
      >
        <option value={10}>10 / page</option>
        <option value={25}>25 / page</option>
        <option value={50}>50 / page</option>
      </select>
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => setPage(page - 1)}
        className="p-1.5 border border-slate-300 rounded-md bg-white disabled:opacity-40"
        aria-label="Page précédente"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <span className="whitespace-nowrap tabular-nums">Page {page} / {pageCount}</span>
      <button
        type="button"
        disabled={page >= pageCount}
        onClick={() => setPage(page + 1)}
        className="p-1.5 border border-slate-300 rounded-md bg-white disabled:opacity-40"
        aria-label="Page suivante"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  </div>
  );
};
