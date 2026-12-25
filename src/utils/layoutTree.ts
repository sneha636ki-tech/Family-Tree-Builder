import type {Edge, Node} from '@xyflow/react';
import type {NormalizedFamily, NormalizedMember, RelationshipResult} from '../types/family';
import {parentChildEdgeId, spouseEdgeId} from './relationship';

export const NODE_WIDTH = 220;
export const NODE_HEIGHT = 88;
const SPOUSE_GAP = 42;
const SIBLING_GAP = 56;
const GENERATION_GAP = 148;

export interface FamilyNodeData extends Record<string, unknown> {
  member: NormalizedMember;
  isSelected: boolean;
  isPathStart: boolean;
  isPathEnd: boolean;
  isOnPath: boolean;
  isDimmed: boolean;
  onQuickCompare?: (id: string) => void;
}

export interface FamilyLayoutResult {
  nodes: Node<FamilyNodeData>[];
  edges: Edge[];
  generationY: Array<{generation: number; y: number; yearRange: string}>;
}

/**
 * Custom generational layout engine for family trees:
 * 1. Groups bloodline anchors with their spouses horizontally on the same row.
 * 2. Places multiple spouses neatly flanking the shared partner so each couple's
 *    children drop straight underneath without edge tangles.
 * 3. Uses bottom-up subtree width measurement so branches never overlap.
 */
export function buildFamilyGraph(
  family: NormalizedFamily,
  options: {
    selectedMemberId: string | null;
    pathFromId: string | null;
    pathToId: string | null;
    relationship: RelationshipResult | null;
    visibleGenerations?: Set<number> | null;
  }
): FamilyLayoutResult {
  const {selectedMemberId, pathFromId, pathToId, relationship, visibleGenerations} = options;

  // Map memberId -> X position (left edge of node card)
  const positionsX = new Map<string, number>();
  const placed = new Set<string>();

  // Determine canonical root anchors (earliest generation members with bloodline descendants)
  const minGen = Math.min(...family.members.map((m) => m.generation));
  const roots = family.members.filter((m) => {
    if (m.generation !== minGen) return false;
    if (m.parents.length > 0) return false;
    return true;
  });

  // Sort roots so members in rootMemberIds appear first
  const preferredOrder = new Set(family.meta.rootMemberIds ?? []);
  roots.sort((a, b) => {
    const pa = preferredOrder.has(a.id) ? 0 : 1;
    const pb = preferredOrder.has(b.id) ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return (a.birthDate ?? '').localeCompare(b.birthDate ?? '');
  });

  const getSpouseList = (m: NormalizedMember): NormalizedMember[] =>
    m.spouses
      .map((s) => family.memberMap.get(s.memberId))
      .filter((x): x is NormalizedMember => Boolean(x));

  const getChildrenOfPair = (a: string, b?: string): NormalizedMember[] => {
    const mA = family.memberMap.get(a);
    if (!mA) return [];
    const list = mA.children
      .map((id) => family.memberMap.get(id))
      .filter((c): c is NormalizedMember => {
        if (!c) return false;
        if (!b) return c.parents.length === 1 || !c.parents.some((p) => p !== a && family.memberMap.get(p));
        return c.parents.includes(a) && c.parents.includes(b);
      });
    list.sort((x, y) => (x.birthDate ?? '').localeCompare(y.birthDate ?? ''));
    return list;
  };

  // Recursive subtree layout returning [leftBound, rightBound] centered around originX
  const layoutUnit = (anchorId: string, originX: number): {width: number; centerX: number} => {
    if (placed.has(anchorId)) {
      const existing = positionsX.get(anchorId) ?? originX;
      return {width: NODE_WIDTH, centerX: existing + NODE_WIDTH / 2};
    }

    const anchor = family.memberMap.get(anchorId);
    if (!anchor) return {width: 0, centerX: originX};

    // Only pull in spouses who haven't been placed yet and aren't bloodline children of another branch already handled
    const unplacedSpouses = getSpouseList(anchor).filter((s) => !placed.has(s.id));

    placed.add(anchorId);
    for (const s of unplacedSpouses) {
      placed.add(s.id);
    }

    // Order the horizontal row: if 2 spouses (e.g. remarriage), put spouse[0] on left, anchor in middle, spouse[1] on right
    let rowMembers: NormalizedMember[];
    if (unplacedSpouses.length === 0) {
      rowMembers = [anchor];
    } else if (unplacedSpouses.length === 1) {
      rowMembers = [anchor, unplacedSpouses[0]];
    } else if (unplacedSpouses.length === 2) {
      rowMembers = [unplacedSpouses[0], anchor, unplacedSpouses[1]];
    } else {
      rowMembers = [unplacedSpouses[0], anchor, ...unplacedSpouses.slice(1)];
    }

    const rowWidth =
      rowMembers.length * NODE_WIDTH + (rowMembers.length - 1) * SPOUSE_GAP;

    // Group children by which spouse pair they belong to, in left-to-right visual order
    const childGroups: Array<{children: NormalizedMember[]; pairCenterOffset: number}> = [];
    const seenChildren = new Set<string>();

    if (unplacedSpouses.length === 0) {
      const kids = getChildrenOfPair(anchor.id);
      const uniqueKids = kids.filter((k) => !placed.has(k.id));
      if (uniqueKids.length > 0) {
        childGroups.push({children: uniqueKids, pairCenterOffset: rowWidth / 2});
        uniqueKids.forEach((k) => seenChildren.add(k.id));
      }
    } else {
      // Map each child to the exact pair index inside rowMembers
      const anchorIdx = rowMembers.findIndex((m) => m.id === anchor.id);
      const anchorCenter = anchorIdx * (NODE_WIDTH + SPOUSE_GAP) + NODE_WIDTH / 2;

      for (const sp of unplacedSpouses) {
        const spIdx = rowMembers.findIndex((m) => m.id === sp.id);
        const spCenter = spIdx * (NODE_WIDTH + SPOUSE_GAP) + NODE_WIDTH / 2;
        const pairKids = getChildrenOfPair(anchor.id, sp.id).filter(
          (k) => !placed.has(k.id) && !seenChildren.has(k.id)
        );
        if (pairKids.length > 0) {
          pairKids.forEach((k) => seenChildren.add(k.id));
          childGroups.push({
            children: pairKids,
            pairCenterOffset: (anchorCenter + spCenter) / 2,
          });
        }
      }

      // Remaining children belonging only to anchor
      const soloKids = anchor.children
        .map((id) => family.memberMap.get(id))
        .filter((k): k is NormalizedMember => Boolean(k && !placed.has(k.id) && !seenChildren.has(k.id)));
      if (soloKids.length > 0) {
        soloKids.sort((x, y) => (x.birthDate ?? '').localeCompare(y.birthDate ?? ''));
        childGroups.push({children: soloKids, pairCenterOffset: anchorCenter});
      }
    }

    // Sort child groups left-to-right by their couple midpoint
    childGroups.sort((a, b) => a.pairCenterOffset - b.pairCenterOffset);

    // Measure & tentatively lay out child subtrees
    let cursorX = 0;
    const childSubtrees: Array<{ids: string[]; startX: number; width: number; targetCenter: number}> = [];

    for (const group of childGroups) {
      const groupStart = cursorX;
      const groupIds: string[] = [];
      for (let i = 0; i < group.children.length; i++) {
        const child = group.children[i];
        if (placed.has(child.id)) continue;
        const sub = layoutUnit(child.id, cursorX);
        groupIds.push(child.id);
        cursorX += sub.width;
        if (i < group.children.length - 1) cursorX += SIBLING_GAP;
      }
      if (groupIds.length > 0) {
        childSubtrees.push({
          ids: groupIds,
          startX: groupStart,
          width: cursorX - groupStart,
          targetCenter: group.pairCenterOffset,
        });
        cursorX += SIBLING_GAP * 1.1;
      }
    }

    const totalChildrenWidth =
      childSubtrees.length > 0
        ? childSubtrees[childSubtrees.length - 1].startX +
          childSubtrees[childSubtrees.length - 1].width
        : 0;

    // Shift subtree helper
    const shiftSubtree = (rootId: string, dx: number, visited = new Set<string>()) => {
      if (dx === 0 || visited.has(rootId)) return;
      visited.add(rootId);
      const cur = positionsX.get(rootId);
      if (cur !== undefined) positionsX.set(rootId, cur + dx);
      const m = family.memberMap.get(rootId);
      if (!m) return;
      for (const s of m.spouses) {
        if (placed.has(s.memberId) && !visited.has(s.memberId)) {
          // Only shift spouse if spouse shares the same horizontal unit
          const sGen = family.memberMap.get(s.memberId)?.generation;
          if (sGen === m.generation) {
            shiftSubtree(s.memberId, dx, visited);
          }
        }
      }
      for (const cId of m.children) {
        if (placed.has(cId)) {
          shiftSubtree(cId, dx, visited);
        }
      }
    };

    const totalWidth = Math.max(rowWidth, totalChildrenWidth);
    const rowStartX = originX + (totalWidth - rowWidth) / 2;

    // Place row members horizontally
    rowMembers.forEach((m, idx) => {
      positionsX.set(m.id, rowStartX + idx * (NODE_WIDTH + SPOUSE_GAP));
    });

    // Center child block under the midpoint of the parents
    if (totalChildrenWidth > 0) {
      const childBlockOffset = originX + (totalWidth - totalChildrenWidth) / 2;
      const visitedShift = new Set<string>(rowMembers.map((m) => m.id));
      for (const group of childSubtrees) {
        for (const id of group.ids) {
          shiftSubtree(id, childBlockOffset, visitedShift);
        }
      }
    }

    return {
      width: totalWidth,
      centerX: originX + totalWidth / 2,
    };
  };

  // Run layout for each disconnected founder cluster side by side
  let nextClusterX = 0;
  for (const r of roots) {
    if (placed.has(r.id)) continue;
    const res = layoutUnit(r.id, nextClusterX);
    nextClusterX += res.width + SIBLING_GAP * 2;
  }

  // Catch any orphaned/unplaced members
  for (const m of family.members) {
    if (!placed.has(m.id)) {
      const res = layoutUnit(m.id, nextClusterX);
      nextClusterX += res.width + SIBLING_GAP * 2;
    }
  }

  // Determine active path highlight sets
  const hasPath = Boolean(relationship && relationship.connected && pathFromId && pathToId);
  const pathNodeSet = new Set<string>(hasPath ? relationship!.pathNodeIds : []);
  const pathEdgeSet = new Set<string>(hasPath ? relationship!.pathEdgeIds : []);

  // Build React Flow nodes
  const visibleMembers = visibleGenerations
    ? family.members.filter((m) => visibleGenerations.has(m.generation))
    : family.members;
  const visibleIds = new Set(visibleMembers.map((m) => m.id));

  const nodes: Node<FamilyNodeData>[] = visibleMembers.map((member) => {
    const x = positionsX.get(member.id) ?? 0;
    const y = member.generation * (NODE_HEIGHT + GENERATION_GAP);
    const isOnPath = pathNodeSet.has(member.id);
    const isPathStart = hasPath && member.id === pathFromId;
    const isPathEnd = hasPath && member.id === pathToId;

    return {
      id: member.id,
      type: 'familyMember',
      position: {x, y},
      data: {
        member,
        isSelected: selectedMemberId === member.id,
        isPathStart,
        isPathEnd,
        isOnPath,
        isDimmed: hasPath && !isOnPath,
      },
      draggable: true,
    };
  });

  // Build React Flow edges
  const edges: Edge[] = [];
  const addedSpouseEdges = new Set<string>();

  for (const member of visibleMembers) {
    // Spouse horizontal edges
    for (const sp of member.spouses) {
      if (!visibleIds.has(sp.memberId)) continue;
      const eId = spouseEdgeId(member.id, sp.memberId);
      if (addedSpouseEdges.has(eId)) continue;
      addedSpouseEdges.add(eId);

      const xA = positionsX.get(member.id) ?? 0;
      const xB = positionsX.get(sp.memberId) ?? 0;
      const leftId = xA <= xB ? member.id : sp.memberId;
      const rightId = xA <= xB ? sp.memberId : member.id;
      const isActive = pathEdgeSet.has(eId);
      const isEnded = sp.type === 'divorced' || sp.type === 'separated';

      edges.push({
        id: eId,
        source: leftId,
        target: rightId,
        sourceHandle: 'right',
        targetHandle: 'left',
        type: 'straight',
        animated: isActive,
        label: isActive ? 'spouse' : undefined,
        labelStyle: isActive
          ? {fill: '#1F5A52', fontWeight: 600, fontSize: 10, fontFamily: 'Plus Jakarta Sans, sans-serif'}
          : undefined,
        labelBgStyle: isActive ? {fill: '#EAF2F0', fillOpacity: 0.95} : undefined,
        labelBgPadding: [5, 3],
        labelBgBorderRadius: 4,
        style: {
          stroke: isActive ? '#1F5A52' : '#9A6B32',
          strokeWidth: isActive ? 3 : 1.75,
          strokeDasharray: isEnded ? '5 4' : isActive ? undefined : '4 3',
          opacity: hasPath && !isActive ? 0.2 : 1,
        },
        zIndex: isActive ? 20 : 1,
      });
    }

    // Parent -> Child edges
    for (const childId of member.children) {
      if (!visibleIds.has(childId)) continue;
      const eId = parentChildEdgeId(member.id, childId);
      const isActive = pathEdgeSet.has(eId);

      edges.push({
        id: eId,
        source: member.id,
        target: childId,
        sourceHandle: 'bottom',
        targetHandle: 'top',
        type: 'smoothstep',
        animated: isActive,
        style: {
          stroke: isActive ? '#1F5A52' : '#94A1AF',
          strokeWidth: isActive ? 3 : 1.5,
          opacity: hasPath && !isActive ? 0.16 : 1,
        },
        zIndex: isActive ? 20 : 0,
      });
    }
  }

  // Compute generation guide rows for subtle left-margin context
  const generationY: Array<{generation: number; y: number; yearRange: string}> = [];
  for (let g = 0; g <= family.maxGeneration; g++) {
    const membersInGen = visibleMembers.filter((m) => m.generation === g);
    if (membersInGen.length === 0) continue;
    const years = membersInGen
      .map((m) => m.birthDate?.slice(0, 4))
      .filter((y): y is string => Boolean(y))
      .map(Number)
      .filter(Number.isFinite);
    const yearRange =
      years.length > 0 ? `${Math.min(...years)}–${Math.max(...years)}` : '';
    generationY.push({
      generation: g,
      y: g * (NODE_HEIGHT + GENERATION_GAP),
      yearRange,
    });
  }

  return {nodes, edges, generationY};
}
