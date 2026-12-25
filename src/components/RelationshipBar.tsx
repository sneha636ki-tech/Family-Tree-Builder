import {ArrowLeftRight, ChevronRight, RotateCcw, Search, X} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {NormalizedFamily, RelationshipResult} from '../types/family';

interface RelationshipBarProps {
  family: NormalizedFamily;
  pathFromId: string | null;
  pathToId: string | null;
  relationship: RelationshipResult | null;
  onChangeFrom: (id: string | null) => void;
  onChangeTo: (id: string | null) => void;
  onSwap: () => void;
  onClearPath: () => void;
  onSelectMember: (id: string) => void;
  onResetLayout: () => void;
}

const CATEGORY_LABEL: Record<RelationshipResult['category'], string> = {
  self: 'Same Individual',
  'direct-lineage': 'Direct Lineage',
  collateral: 'Blood Relative',
  'by-marriage': 'By Marriage',
  blended: 'Blended Family',
  unrelated: 'Not Connected',
};

export function RelationshipBar({
  family,
  pathFromId,
  pathToId,
  relationship,
  onChangeFrom,
  onChangeTo,
  onSwap,
  onClearPath,
  onSelectMember,
  onResetLayout,
}: RelationshipBarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const sortedMembers = useMemo(
    () =>
      [...family.members].sort((a, b) => {
        if (a.generation !== b.generation) return a.generation - b.generation;
        return a.fullName.localeCompare(b.fullName);
      }),
    [family.members]
  );

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return sortedMembers
      .filter(
        (m) =>
          m.fullName.toLowerCase().includes(q) ||
          (m.occupation ?? '').toLowerCase().includes(q) ||
          (m.location ?? '').toLowerCase().includes(q) ||
          m.id.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [searchQuery, sortedMembers]);

  const fromMember = pathFromId ? family.memberMap.get(pathFromId) : null;
  const toMember = pathToId ? family.memberMap.get(pathToId) : null;

  return (
    <div className="bg-white border-b border-[#dce2e8] shrink-0">
      {/* Primary Toolbar Row */}
      <div className="px-4 md:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Quick Jump Search */}
        <div className="relative w-full sm:w-56 shrink-0">
          <Search className="w-3.5 h-3.5 text-[#5a6674] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Find a member..."
            aria-label="Find a family member"
            className="w-full h-9 pl-8 pr-7 text-xs bg-[#f6f7f8] border border-[#dce2e8] rounded-md text-[#141a21] placeholder:text-[#6b7785] focus:outline-none focus:border-[#1f5a52] focus:bg-white transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#6b7785] hover:text-[#141a21] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {searchOpen && searchQuery.trim() && (
            <div className="absolute left-0 right-0 top-10 z-30 bg-white border border-[#dce2e8] rounded-md shadow-[0_8px_24px_rgba(20,26,33,0.12)] py-1">
              {searchMatches.length === 0 ? (
                <div className="px-3 py-2 text-xs text-[#5a6674]">No members match "{searchQuery}".</div>
              ) : (
                searchMatches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onMouseDown={() => {
                      onSelectMember(m.id);
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-[#f4f6f8] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#141a21] truncate">{m.fullName}</span>
                    <span className="font-mono-num text-[11px] text-[#5a6674] shrink-0">
                      Gen {m.generation + 1}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Shortest-Path Relationship Finder Controls */}
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0 justify-start lg:justify-center">
          <span className="text-xs font-medium text-[#5a6674] whitespace-nowrap shrink-0">
            Relation
          </span>

          <select
            aria-label="Select Person A"
            value={pathFromId ?? ''}
            onChange={(e) => onChangeFrom(e.target.value || null)}
            className="h-9 max-w-[180px] px-2.5 text-xs bg-white border border-[#dce2e8] rounded-md text-[#141a21] focus:outline-none focus:border-[#1f5a52] cursor-pointer"
          >
            <option value="">Person A…</option>
            {sortedMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onSwap}
            disabled={!pathFromId && !pathToId}
            title="Swap Person A and Person B"
            aria-label="Swap Person A and Person B"
            className="h-9 w-9 inline-flex items-center justify-center rounded-md border border-[#dce2e8] text-[#4a5664] hover:text-[#141a21] hover:border-[#94a1af] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>

          <select
            aria-label="Select Person B"
            value={pathToId ?? ''}
            onChange={(e) => onChangeTo(e.target.value || null)}
            className="h-9 max-w-[180px] px-2.5 text-xs bg-white border border-[#dce2e8] rounded-md text-[#141a21] focus:outline-none focus:border-[#1f5a52] cursor-pointer"
          >
            <option value="">Person B…</option>
            {sortedMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName}
              </option>
            ))}
          </select>

          {(pathFromId || pathToId) && (
            <button
              type="button"
              onClick={onClearPath}
              className="h-9 px-2.5 text-xs font-medium text-[#5a6674] hover:text-[#141a21] hover:bg-[#f4f6f8] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {/* Reset Layout Button */}
        <button
          type="button"
          onClick={onResetLayout}
          title="Reset tree layout and fit view"
          className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#394552] hover:text-[#141a21] border border-[#dce2e8] hover:border-[#94a1af] bg-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset view
        </button>
      </div>

      {/* Shortest-Path Result Strip */}
      {relationship && fromMember && toMember && (
        <div className="px-4 md:px-6 py-3 bg-[#f3f8f7] border-t border-[#d6e5e1] flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="font-display text-lg font-semibold text-[#1f5a52]">
                {relationship.label}
              </span>
              <span className="text-xs text-[#3a4f4b]">
                {relationship.connected
                  ? `${CATEGORY_LABEL[relationship.category]} · ${relationship.degrees} ${
                      relationship.degrees === 1 ? 'degree' : 'degrees'
                    }`
                  : 'No connecting path'}
              </span>
            </div>
            <p className="text-xs text-[#3a4f4b]">{relationship.explanation}</p>
          </div>

          {relationship.connected && relationship.steps.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 text-xs text-[#2a3b38] pt-0.5">
              <button
                type="button"
                onClick={() => onSelectMember(fromMember.id)}
                className="font-semibold text-[#141a21] hover:text-[#1f5a52] hover:underline cursor-pointer"
              >
                {fromMember.firstName} {fromMember.lastName}
              </button>
              {relationship.steps.map((step) => {
                const nextMember = family.memberMap.get(step.toId);
                if (!nextMember) return null;
                return (
                  <span key={`${step.fromId}-${step.toId}-${step.edgeType}`} className="inline-flex items-center gap-1">
                    <ChevronRight className="w-3 h-3 text-[#6c8680]" aria-hidden="true" />
                    <span className="font-mono-num text-[10px] text-[#4c6b65]">
                      {step.relationPhrase}
                    </span>
                    <ChevronRight className="w-3 h-3 text-[#6c8680]" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => onSelectMember(nextMember.id)}
                      className="font-medium text-[#141a21] hover:text-[#1f5a52] hover:underline cursor-pointer"
                    >
                      {nextMember.firstName} {nextMember.lastName}
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
