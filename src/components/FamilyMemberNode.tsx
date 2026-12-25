import {memo, useState} from 'react';
import {Handle, Position, type NodeProps} from '@xyflow/react';
import type {FamilyNodeData} from '../utils/layoutTree';
import {formatLifespan} from '../utils/validateFamily';

function FamilyMemberNodeComponent({data}: NodeProps) {
  const {member, isSelected, isPathStart, isPathEnd, isOnPath, isDimmed} =
    data as FamilyNodeData;
  const [imgError, setImgError] = useState(false);

  const lifespan = formatLifespan(member);
  const isDeceased = Boolean(member.deathDate);

  // Determine border and surface styling with single-level depth
  let cardClasses = 'bg-white border-[#dce2e8] hover:border-[#94a1af]';
  let shadowStyle = 'shadow-[0_1px_2px_rgba(20,26,33,0.04)]';

  if (isPathStart || isPathEnd) {
    cardClasses = 'bg-[#eaf2f0] border-[#1f5a52] ring-2 ring-[#1f5a52]/20';
    shadowStyle = 'shadow-[0_4px_12px_rgba(31,90,82,0.14)]';
  } else if (isOnPath) {
    cardClasses = 'bg-[#f4f8f7] border-[#1f5a52]';
    shadowStyle = 'shadow-[0_2px_8px_rgba(31,90,82,0.10)]';
  } else if (isSelected) {
    cardClasses = 'bg-white border-[#1f5a52] ring-2 ring-[#1f5a52]/15';
    shadowStyle = 'shadow-[0_4px_12px_rgba(20,26,33,0.08)]';
  }

  return (
    <div
      className={`group relative w-[220px] h-[88px] rounded-lg border px-3.5 py-2.5 flex items-center gap-3 transition-[opacity,border-color,box-shadow,background-color] duration-200 cursor-pointer select-none ${cardClasses} ${shadowStyle} ${
        isDimmed ? 'opacity-30 hover:opacity-75' : 'opacity-100'
      }`}
    >
      {/* Hidden clean handles on all 4 sides for orthogonal lineage & horizontal spouse edges */}
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        className="!w-2 !h-2 !bg-transparent !border-0 !min-w-0 !min-h-0"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        className="!w-2 !h-2 !bg-transparent !border-0 !min-w-0 !min-h-0"
      />
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        className="!w-2 !h-2 !bg-transparent !border-0 !min-w-0 !min-h-0"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right"
        className="!w-2 !h-2 !bg-transparent !border-0 !min-w-0 !min-h-0"
      />

      {/* Explicit A / B endpoint label when active in shortest-path traversal */}
      {(isPathStart || isPathEnd) && (
        <span
          className="absolute -top-2.5 left-3 px-1.5 py-0.5 text-[10px] font-mono font-medium bg-[#1f5a52] text-white rounded leading-none"
          aria-label={isPathStart ? 'Path start person' : 'Path end person'}
        >
          {isPathStart ? 'Person A' : 'Person B'}
        </span>
      )}

      {/* Portrait or heirloom typographic monogram */}
      <div
        className={`w-11 h-11 rounded-md shrink-0 overflow-hidden flex items-center justify-center border ${
          isOnPath || isSelected
            ? 'bg-[#dcebe7] border-[#b7d3cd] text-[#1f5a52]'
            : isDeceased
              ? 'bg-[#f1f3f5] border-[#dce2e8] text-[#4c5866]'
              : 'bg-[#f4f6f8] border-[#e2e7ec] text-[#28323e]'
        }`}
      >
        {member.photoUrl && !imgError ? (
          <img
            src={member.photoUrl}
            alt={member.fullName}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="font-display text-sm font-semibold tracking-tight">
            {member.initials}
          </span>
        )}
      </div>

      {/* Text hierarchy */}
      <div className="min-w-0 flex-1 flex flex-col justify-center gap-0.5">
        <div className="font-display text-[15px] font-semibold leading-tight text-[#141a21] truncate">
          {member.fullName}
        </div>
        <div className="font-mono-num text-[11px] text-[#5a6674] leading-tight truncate">
          {lifespan}
        </div>
        <div className="text-[11px] text-[#4a5664] leading-tight truncate">
          {member.occupation || member.location || `Gen ${member.generation + 1}`}
        </div>
      </div>
    </div>
  );
}

export const FamilyMemberNode = memo(FamilyMemberNodeComponent);
