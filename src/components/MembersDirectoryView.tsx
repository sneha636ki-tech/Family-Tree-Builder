import {ArrowRight, Search, X} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {NormalizedFamily} from '../types/family';
import {formatLifespan} from '../utils/validateFamily';

interface MembersDirectoryViewProps {
  family: NormalizedFamily;
  onInspectInTree: (memberId: string) => void;
  onComparePair: (fromId: string, toId: string) => void;
}

export function MembersDirectoryView({
  family,
  onInspectInTree,
  onComparePair,
}: MembersDirectoryViewProps) {
  const [query, setQuery] = useState('');
  const [genFilter, setGenFilter] = useState<number | 'all'>('all');

  const generations = useMemo(() => {
    const arr: number[] = [];
    for (let g = 0; g <= family.maxGeneration; g++) arr.push(g);
    return arr;
  }, [family.maxGeneration]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return family.members
      .filter((m) => (genFilter === 'all' ? true : m.generation === genFilter))
      .filter((m) => {
        if (!q) return true;
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.id.toLowerCase().includes(q) ||
          (m.occupation ?? '').toLowerCase().includes(q) ||
          (m.location ?? '').toLowerCase().includes(q) ||
          (m.birthPlace ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.generation !== b.generation) return a.generation - b.generation;
        return (a.birthDate ?? '').localeCompare(b.birthDate ?? '');
      });
  }, [family.members, genFilter, query]);

  const livingCount = useMemo(
    () => family.members.filter((m) => !m.deathDate).length,
    [family.members]
  );

  return (
    <main className="flex-1 overflow-y-auto bg-[#f6f7f8]">
      <div className="max-w-[1160px] mx-auto px-6 py-10 space-y-8">
        {/* Heading & Quiet Summary */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#dce2e8] pb-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[#141a21]">
              Members Directory
            </h1>
            <p className="text-sm text-[#5a6674]">
              {family.meta.familyName}
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="tabular-nums">{family.members.length} recorded</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="tabular-nums">{livingCount} living</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="tabular-nums">{family.maxGeneration + 1} generations</span>
            </p>
          </div>
          {family.members.length >= 2 && (
            <button
              type="button"
              onClick={() => onComparePair(family.members[0].id, family.members[family.members.length - 1].id)}
              className="px-4 py-2 text-xs font-medium text-[#1f5a52] bg-[#eaf2f0] hover:bg-[#dcebe7] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
            >
              Trace oldest to youngest
            </button>
          )}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#eaeef2] rounded-lg overflow-x-auto">
            <button
              type="button"
              onClick={() => setGenFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                genFilter === 'all'
                  ? 'bg-white text-[#141a21] shadow-sm'
                  : 'text-[#5a6674] hover:text-[#141a21]'
              }`}
            >
              All Generations
            </button>
            {generations.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenFilter(g)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  genFilter === g
                    ? 'bg-white text-[#141a21] shadow-sm'
                    : 'text-[#5a6674] hover:text-[#141a21]'
                }`}
              >
                Gen {g + 1}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#5a6674] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by name, role, city…"
              aria-label="Filter members"
              className="w-full h-9 pl-8 pr-7 text-xs bg-white border border-[#dce2e8] rounded-md text-[#141a21] placeholder:text-[#6b7785] focus:outline-none focus:border-[#1f5a52]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6b7785] hover:text-[#141a21] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* High-Density Single-Elevation Table */}
        <div className="bg-white border border-[#dce2e8] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#dce2e8] bg-[#fafbfc] text-[11px] font-semibold text-[#5a6674]">
                  <th className="py-3 pl-5 pr-3">ID</th>
                  <th className="py-3 px-3">Name</th>
                  <th className="py-3 px-3">Gen</th>
                  <th className="py-3 px-3">Lifespan</th>
                  <th className="py-3 px-3">Occupation</th>
                  <th className="py-3 px-3">Residence</th>
                  <th className="py-3 px-3 text-right">Links</th>
                  <th className="py-3 pl-3 pr-5 text-right">Tree</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf0f3] text-xs">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-[#5a6674]">
                      No members match your current filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((m) => {
                    const linkCount = m.parents.length + m.spouses.length + m.children.length;
                    return (
                      <tr
                        key={m.id}
                        onClick={() => onInspectInTree(m.id)}
                        className="hover:bg-[#f6f8fa] transition-colors cursor-pointer group"
                      >
                        <td className="py-3 pl-5 pr-3 font-mono-num text-[#5a6674] whitespace-nowrap">
                          {m.id}
                        </td>
                        <td className="py-3 px-3 font-medium text-[#141a21] whitespace-nowrap group-hover:text-[#1f5a52]">
                          {m.fullName}
                        </td>
                        <td className="py-3 px-3 font-mono-num text-[#5a6674] whitespace-nowrap">
                          {m.generation + 1}
                        </td>
                        <td className="py-3 px-3 font-mono-num text-[#394552] whitespace-nowrap">
                          {formatLifespan(m)}
                        </td>
                        <td className="py-3 px-3 text-[#394552] whitespace-nowrap">
                          {m.occupation || '—'}
                        </td>
                        <td className="py-3 px-3 text-[#5a6674] whitespace-nowrap">
                          {m.location || '—'}
                        </td>
                        <td className="py-3 px-3 font-mono-num text-[#5a6674] text-right whitespace-nowrap">
                          {linkCount}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-[#1f5a52] font-medium">
                            Inspect
                            <ArrowRight className="w-3 h-3" />
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
