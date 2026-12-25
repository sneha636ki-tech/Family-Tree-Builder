import {ArrowRight, GitBranch, MapPin, X} from 'lucide-react';
import {useState} from 'react';
import type {NormalizedFamily, NormalizedMember} from '../types/family';
import {getDirectRelatives} from '../utils/relationship';
import {calculateAge, extractYear, formatFullDate, formatLifespan} from '../utils/validateFamily';

interface MemberDetailDrawerProps {
  family: NormalizedFamily;
  member: NormalizedMember;
  pathFromId: string | null;
  pathToId: string | null;
  onClose: () => void;
  onSelectMember: (id: string) => void;
  onSetPathFrom: (id: string) => void;
  onSetPathTo: (id: string) => void;
}

export function MemberDetailDrawer({
  family,
  member,
  pathFromId,
  pathToId,
  onClose,
  onSelectMember,
  onSetPathFrom,
  onSetPathTo,
}: MemberDetailDrawerProps) {
  const [imgError, setImgError] = useState(false);
  const relatives = getDirectRelatives(family, member.id);
  const age = calculateAge(member);
  const isDeceased = Boolean(member.deathDate);

  const isFrom = pathFromId === member.id;
  const isTo = pathToId === member.id;

  return (
    <aside
      aria-label={`Details for ${member.fullName}`}
      className="fixed inset-y-0 right-0 z-40 w-full max-w-[400px] bg-white border-l border-[#dce2e8] shadow-[0_8px_32px_rgba(20,26,33,0.12)] flex flex-col lg:static lg:z-auto lg:w-[380px] lg:shrink-0 lg:shadow-none"
    >
      {/* Drawer Header */}
      <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-[#edf0f3]">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-lg shrink-0 bg-[#eaf2f0] border border-[#c6dbd6] text-[#1f5a52] flex items-center justify-center overflow-hidden">
            {member.photoUrl && !imgError ? (
              <img
                src={member.photoUrl}
                alt={member.fullName}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-display text-base font-semibold">{member.initials}</span>
            )}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold text-[#141a21] leading-tight truncate">
              {member.fullName}
            </h2>
            <p className="text-xs text-[#5a6674] mt-0.5 truncate">
              Generation {member.generation + 1}
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-num">{formatLifespan(member)}</span>
              {age ? ` (${isDeceased ? `aged ${age}` : `${age} yrs`})` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close member details"
          className="p-1.5 rounded-md text-[#5a6674] hover:text-[#141a21] hover:bg-[#f4f6f8] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#1f5a52]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
        {/* Shortest-Path Action Row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSetPathFrom(member.id)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1f5a52] ${
              isFrom
                ? 'bg-[#1f5a52] text-white border-[#1f5a52]'
                : 'bg-white text-[#141a21] border-[#dce2e8] hover:border-[#1f5a52] hover:text-[#1f5a52]'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            {isFrom ? 'Selected as A' : 'Compare as A'}
          </button>
          <button
            type="button"
            onClick={() => onSetPathTo(member.id)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1f5a52] ${
              isTo
                ? 'bg-[#1f5a52] text-white border-[#1f5a52]'
                : 'bg-white text-[#141a21] border-[#dce2e8] hover:border-[#1f5a52] hover:text-[#1f5a52]'
            }`}
          >
            <ArrowRight className="w-3.5 h-3.5" />
            {isTo ? 'Selected as B' : 'Compare as B'}
          </button>
        </div>

        {/* Biography */}
        {member.bio && (
          <section className="space-y-1.5">
            <h3 className="text-xs font-semibold text-[#141a21]">Biography</h3>
            <p className="text-sm text-[#394552] leading-relaxed">{member.bio}</p>
          </section>
        )}

        {/* Vital Record Grid */}
        <section className="pt-4 border-t border-[#edf0f3] space-y-3">
          <h3 className="text-xs font-semibold text-[#141a21]">Vital Record</h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            <div>
              <dt className="text-[#5a6674]">Member ID</dt>
              <dd className="font-mono-num text-[#141a21] mt-0.5">{member.id}</dd>
            </div>
            <div>
              <dt className="text-[#5a6674]">Gender</dt>
              <dd className="text-[#141a21] mt-0.5 capitalize">{member.gender}</dd>
            </div>
            <div>
              <dt className="text-[#5a6674]">Born</dt>
              <dd className="font-mono-num text-[#141a21] mt-0.5">
                {formatFullDate(member.birthDate)}
              </dd>
            </div>
            <div>
              <dt className="text-[#5a6674]">{isDeceased ? 'Died' : 'Status'}</dt>
              <dd className="font-mono-num text-[#141a21] mt-0.5">
                {isDeceased ? formatFullDate(member.deathDate) : 'Living'}
              </dd>
            </div>
            {member.maidenName && (
              <div>
                <dt className="text-[#5a6674]">Birth Surname</dt>
                <dd className="text-[#141a21] mt-0.5">{member.maidenName}</dd>
              </div>
            )}
            {member.occupation && (
              <div>
                <dt className="text-[#5a6674]">Occupation</dt>
                <dd className="text-[#141a21] mt-0.5">{member.occupation}</dd>
              </div>
            )}
            {member.birthPlace && (
              <div className="col-span-2">
                <dt className="text-[#5a6674]">Birthplace</dt>
                <dd className="text-[#141a21] mt-0.5">{member.birthPlace}</dd>
              </div>
            )}
            {member.location && (
              <div className="col-span-2">
                <dt className="text-[#5a6674]">Residence</dt>
                <dd className="text-[#141a21] mt-0.5 inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#5a6674]" />
                  {member.location}
                </dd>
              </div>
            )}
          </dl>
        </section>

        {/* Quiet unboxed metadata line for tags */}
        {member.tags.length > 0 && (
          <section className="pt-4 border-t border-[#edf0f3] space-y-1.5">
            <h3 className="text-xs font-semibold text-[#141a21]">Keywords</h3>
            <p className="text-xs text-[#5a6674] leading-relaxed">
              {member.tags.join(' · ')}
            </p>
          </section>
        )}

        {/* Archive Notes */}
        {member.notes && (
          <section className="pt-4 border-t border-[#edf0f3] space-y-1.5">
            <h3 className="text-xs font-semibold text-[#141a21]">Archive Notes</h3>
            <p className="text-xs text-[#4a5664] leading-relaxed">{member.notes}</p>
          </section>
        )}

        {/* Immediate Connections */}
        <section className="pt-4 border-t border-[#edf0f3] space-y-4">
          <h3 className="text-xs font-semibold text-[#141a21]">Direct Connections</h3>

          <RelativeGroup
            title="Parents"
            emptyLabel="Root ancestor (none recorded)"
            items={relatives.parents.map((p) => ({
              member: p,
              note: formatLifespan(p),
            }))}
            onSelectMember={onSelectMember}
          />

          <RelativeGroup
            title={relatives.spouses.length > 1 ? 'Spouses / Partners' : 'Spouse / Partner'}
            emptyLabel="None recorded"
            items={relatives.spouses.map((s) => {
              const span =
                s.startDate && s.endDate
                  ? `${extractYear(s.startDate)}–${extractYear(s.endDate)}`
                  : s.startDate
                    ? `m. ${extractYear(s.startDate)}`
                    : s.type;
              return {
                member: s.member,
                note: `${s.type} · ${span}`,
              };
            })}
            onSelectMember={onSelectMember}
          />

          <RelativeGroup
            title="Siblings"
            emptyLabel="No siblings recorded"
            items={relatives.siblings.map((sib) => ({
              member: sib.member,
              note: sib.half ? `Half-sibling · ${formatLifespan(sib.member)}` : formatLifespan(sib.member),
            }))}
            onSelectMember={onSelectMember}
          />

          <RelativeGroup
            title="Children"
            emptyLabel="No children recorded"
            items={relatives.children.map((c) => ({
              member: c,
              note: formatLifespan(c),
            }))}
            onSelectMember={onSelectMember}
          />
        </section>
      </div>
    </aside>
  );
}

function RelativeGroup({
  title,
  emptyLabel,
  items,
  onSelectMember,
}: {
  title: string;
  emptyLabel: string;
  items: Array<{member: NormalizedMember; note: string}>;
  onSelectMember: (id: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-medium text-[#5a6674]">{title}</div>
      {items.length === 0 ? (
        <div className="text-xs text-[#7c8794]">{emptyLabel}</div>
      ) : (
        <ul className="divide-y divide-[#f0f3f6]">
          {items.map(({member, note}) => (
            <li key={member.id}>
              <button
                type="button"
                onClick={() => onSelectMember(member.id)}
                className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-[#f6f8fa] -mx-2 px-2 rounded-md transition-colors cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#1f5a52]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#141a21] group-hover:text-[#1f5a52] truncate transition-colors">
                    {member.fullName}
                  </div>
                  <div className="font-mono-num text-[11px] text-[#5a6674] truncate">{note}</div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#8a96a3] group-hover:text-[#1f5a52] shrink-0 transition-colors" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
