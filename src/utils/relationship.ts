import type {
  Gender,
  KinshipEdgeType,
  NormalizedFamily,
  NormalizedMember,
  PathStep,
  RelationshipCategory,
  RelationshipResult,
} from '../types/family';

/** Canonical edge IDs shared with React Flow edge renderer. */
export function parentChildEdgeId(parentId: string, childId: string): string {
  return `pc:${parentId}->${childId}`;
}

export function spouseEdgeId(aId: string, bId: string): string {
  return aId < bId ? `spouse:${aId}--${bId}` : `spouse:${bId}--${aId}`;
}

interface GraphNeighbor {
  id: string;
  edgeType: KinshipEdgeType;
  edgeId: string;
}

function buildAdjacency(family: NormalizedFamily): Map<string, GraphNeighbor[]> {
  const adj = new Map<string, GraphNeighbor[]>();
  const push = (from: string, n: GraphNeighbor) => {
    let list = adj.get(from);
    if (!list) {
      list = [];
      adj.set(from, list);
    }
    if (!list.some((x) => x.id === n.id && x.edgeType === n.edgeType)) {
      list.push(n);
    }
  };

  for (const m of family.members) {
    for (const pId of m.parents) {
      if (!family.memberMap.has(pId)) continue;
      const edgeId = parentChildEdgeId(pId, m.id);
      push(m.id, {id: pId, edgeType: 'parent', edgeId});
      push(pId, {id: m.id, edgeType: 'child', edgeId});
    }
    for (const sp of m.spouses) {
      if (!family.memberMap.has(sp.memberId)) continue;
      const edgeId = spouseEdgeId(m.id, sp.memberId);
      push(m.id, {id: sp.memberId, edgeType: 'spouse', edgeId});
    }
  }
  return adj;
}

function gendered(gender: Gender, male: string, female: string, neutral: string): string {
  if (gender === 'male') return male;
  if (gender === 'female') return female;
  return neutral;
}

function ordinal(n: number): string {
  if (n === 1) return 'First';
  if (n === 2) return 'Second';
  if (n === 3) return 'Third';
  if (n === 4) return 'Fourth';
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  const mod10 = n % 10;
  if (mod10 === 1) return `${n}st`;
  if (mod10 === 2) return `${n}nd`;
  if (mod10 === 3) return `${n}rd`;
  return `${n}th`;
}

function greatPrefix(count: number): string {
  if (count <= 0) return '';
  if (count === 1) return 'Great-';
  return `${count}× Great-`;
}

function removedPhrase(diff: number): string {
  if (diff === 0) return '';
  if (diff === 1) return ' once removed';
  if (diff === 2) return ' twice removed';
  if (diff === 3) return ' thrice removed';
  return ` ${diff} times removed`;
}

function stepPhrase(edgeType: KinshipEdgeType, toMember: NormalizedMember): string {
  switch (edgeType) {
    case 'parent':
      return gendered(toMember.gender, 'father', 'mother', 'parent');
    case 'child':
      return gendered(toMember.gender, 'son', 'daughter', 'child');
    case 'spouse':
      return gendered(toMember.gender, 'husband', 'wife', 'spouse');
  }
}

/**
 * Computes ancestor depth map (ancestorId -> shortest upward distance from startId).
 */
function getAncestorDistances(family: NormalizedFamily, startId: string): Map<string, number> {
  const dist = new Map<string, number>([[startId, 0]]);
  const queue: string[] = [startId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curDist = dist.get(cur)!;
    const member = family.memberMap.get(cur);
    if (!member) continue;
    for (const pId of member.parents) {
      if (family.memberMap.has(pId) && !dist.has(pId)) {
        dist.set(pId, curDist + 1);
        queue.push(pId);
      }
    }
  }
  return dist;
}

interface BloodKinship {
  label: string;
  inverseLabel: string;
  category: RelationshipCategory;
  up: number;
  down: number;
  commonAncestorIds: string[];
  isHalf?: boolean;
}

/**
 * Determines exact consanguineous (blood/adoptive lineage) relationship via
 * Lowest Common Ancestor (LCA) when both individuals share an ancestor.
 */
function classifyBloodKinship(
  family: NormalizedFamily,
  from: NormalizedMember,
  to: NormalizedMember
): BloodKinship | null {
  const ancFrom = getAncestorDistances(family, from.id);
  const ancTo = getAncestorDistances(family, to.id);

  let bestSum = Infinity;
  let bestUp = 0;
  let bestDown = 0;
  let lcas: string[] = [];

  for (const [id, dFrom] of ancFrom.entries()) {
    const dTo = ancTo.get(id);
    if (dTo === undefined) continue;
    const sum = dFrom + dTo;
    if (sum < bestSum) {
      bestSum = sum;
      bestUp = dFrom;
      bestDown = dTo;
      lcas = [id];
    } else if (sum === bestSum && dFrom === bestUp && dTo === bestDown) {
      lcas.push(id);
    }
  }

  if (bestSum === Infinity) return null;

  // Determine whether siblings/half-siblings share both parents
  let isHalf = false;
  if (bestUp === 1 && bestDown === 1) {
    const shared = from.parents.filter((p) => to.parents.includes(p));
    const hasTwoEach = from.parents.length >= 2 && to.parents.length >= 2;
    isHalf = hasTwoEach && shared.length === 1;
  }

  const label = describeFromUpDown(bestUp, bestDown, to.gender, isHalf);
  const inverseLabel = describeFromUpDown(bestDown, bestUp, from.gender, isHalf);
  const category: RelationshipCategory =
    bestUp === 0 || bestDown === 0 ? 'direct-lineage' : 'collateral';

  return {
    label,
    inverseLabel,
    category,
    up: bestUp,
    down: bestDown,
    commonAncestorIds: lcas,
    isHalf,
  };
}

/**
 * Describes what `to` is to `from`, given `up` steps from `from` to LCA
 * and `down` steps from LCA down to `to`.
 */
function describeFromUpDown(up: number, down: number, toGender: Gender, isHalf = false): string {
  // Direct ancestor of `from`
  if (down === 0) {
    if (up === 1) return gendered(toGender, 'Father', 'Mother', 'Parent');
    if (up === 2) return gendered(toGender, 'Grandfather', 'Grandmother', 'Grandparent');
    return `${greatPrefix(up - 2)}${gendered(toGender, 'Grandfather', 'Grandmother', 'Grandparent')}`;
  }

  // Direct descendant of `from`
  if (up === 0) {
    if (down === 1) return gendered(toGender, 'Son', 'Daughter', 'Child');
    if (down === 2) return gendered(toGender, 'Grandson', 'Granddaughter', 'Grandchild');
    return `${greatPrefix(down - 2)}${gendered(toGender, 'Grandson', 'Granddaughter', 'Grandchild')}`;
  }

  // Siblings
  if (up === 1 && down === 1) {
    const prefix = isHalf ? 'Half-' : '';
    return `${prefix}${gendered(toGender, 'Brother', 'Sister', 'Sibling')}`;
  }

  // Aunt / Uncle (and Great-Aunt / Great-Uncle)
  if (down === 1 && up >= 2) {
    if (up === 2) return gendered(toGender, 'Uncle', 'Aunt', 'Aunt/Uncle');
    return `${greatPrefix(up - 2)}${gendered(toGender, 'Uncle', 'Aunt', 'Aunt/Uncle')}`;
  }

  // Niece / Nephew (and Great-Niece / Great-Nephew)
  if (up === 1 && down >= 2) {
    if (down === 2) return gendered(toGender, 'Nephew', 'Niece', 'Niece/Nephew');
    return `${greatPrefix(down - 2)}${gendered(toGender, 'Nephew', 'Niece', 'Niece/Nephew')}`;
  }

  // Cousins
  const cousinDegree = Math.min(up, down) - 1;
  const removed = Math.abs(up - down);
  return `${ordinal(cousinDegree)} Cousin${removedPhrase(removed)}`;
}

function classifyByTraversalPattern(
  family: NormalizedFamily,
  steps: PathStep[],
  from: NormalizedMember,
  to: NormalizedMember
): {label: string; inverseLabel: string; category: RelationshipCategory} {
  const sig = steps.map((s) => (s.edgeType === 'parent' ? 'U' : s.edgeType === 'child' ? 'D' : 'S')).join('');

  switch (sig) {
    case 'S':
      return {
        label: gendered(to.gender, 'Husband', 'Wife', 'Spouse'),
        inverseLabel: gendered(from.gender, 'Husband', 'Wife', 'Spouse'),
        category: 'by-marriage',
      };
    case 'SU':
      return {
        label: gendered(to.gender, 'Father-in-law', 'Mother-in-law', 'Parent-in-law'),
        inverseLabel: gendered(from.gender, 'Son-in-law', 'Daughter-in-law', 'Child-in-law'),
        category: 'by-marriage',
      };
    case 'DS':
      return {
        label: gendered(to.gender, 'Son-in-law', 'Daughter-in-law', 'Child-in-law'),
        inverseLabel: gendered(from.gender, 'Father-in-law', 'Mother-in-law', 'Parent-in-law'),
        category: 'by-marriage',
      };
    case 'US':
      return {
        label: gendered(to.gender, 'Stepfather', 'Stepmother', 'Stepparent'),
        inverseLabel: gendered(from.gender, 'Stepson', 'Stepdaughter', 'Stepchild'),
        category: 'blended',
      };
    case 'SD':
      return {
        label: gendered(to.gender, 'Stepson', 'Stepdaughter', 'Stepchild'),
        inverseLabel: gendered(from.gender, 'Stepfather', 'Stepmother', 'Stepparent'),
        category: 'blended',
      };
    case 'SUD':
    case 'UDS':
      return {
        label: gendered(to.gender, 'Brother-in-law', 'Sister-in-law', 'Sibling-in-law'),
        inverseLabel: gendered(from.gender, 'Brother-in-law', 'Sister-in-law', 'Sibling-in-law'),
        category: 'by-marriage',
      };
    case 'SUDS':
      return {
        label: 'Co-Sibling-in-law',
        inverseLabel: 'Co-Sibling-in-law',
        category: 'by-marriage',
      };
    case 'UUDS':
      return {
        label: gendered(to.gender, 'Uncle (by marriage)', 'Aunt (by marriage)', 'Aunt/Uncle (by marriage)'),
        inverseLabel: gendered(from.gender, 'Nephew (by marriage)', 'Niece (by marriage)', 'Niece/Nephew (by marriage)'),
        category: 'by-marriage',
      };
    case 'SUDD':
      return {
        label: gendered(to.gender, 'Nephew (by marriage)', 'Niece (by marriage)', 'Niece/Nephew (by marriage)'),
        inverseLabel: gendered(from.gender, 'Uncle (by marriage)', 'Aunt (by marriage)', 'Aunt/Uncle (by marriage)'),
        category: 'by-marriage',
      };
    case 'UUUDS':
      return {
        label: gendered(to.gender, 'Great-Uncle (by marriage)', 'Great-Aunt (by marriage)', 'Great-Aunt/Uncle (by marriage)'),
        inverseLabel: gendered(from.gender, 'Great-Nephew (by marriage)', 'Great-Niece (by marriage)', 'Great-Niece/Nephew (by marriage)'),
        category: 'by-marriage',
      };
    case 'SUDDD':
      return {
        label: gendered(to.gender, 'Great-Nephew (by marriage)', 'Great-Niece (by marriage)', 'Great-Niece/Nephew (by marriage)'),
        inverseLabel: gendered(from.gender, 'Great-Uncle (by marriage)', 'Great-Aunt (by marriage)', 'Great-Aunt/Uncle (by marriage)'),
        category: 'by-marriage',
      };
    case 'SUU':
      return {
        label: gendered(to.gender, 'Grandfather-in-law', 'Grandmother-in-law', 'Grandparent-in-law'),
        inverseLabel: gendered(from.gender, 'Grandson-in-law', 'Granddaughter-in-law', 'Grandchild-in-law'),
        category: 'by-marriage',
      };
    case 'DDS':
      return {
        label: gendered(to.gender, 'Grandson-in-law', 'Granddaughter-in-law', 'Grandchild-in-law'),
        inverseLabel: gendered(from.gender, 'Grandfather-in-law', 'Grandmother-in-law', 'Grandparent-in-law'),
        category: 'by-marriage',
      };
    case 'DUS':
      return {
        label: 'Co-Parent (Child’s Other Parent)',
        inverseLabel: 'Co-Parent (Child’s Other Parent)',
        category: 'blended',
      };
    default: {
      // Check if it's a blood relative plus a single spouse hop at the start or end
      const hasOnlyEndSpouse = /^U+D+S$/.test(sig);
      if (hasOnlyEndSpouse && steps.length >= 2) {
        const lastStepFrom = family.memberMap.get(steps[steps.length - 1].fromId);
        if (lastStepFrom) {
          const blood = classifyBloodKinship(family, from, lastStepFrom);
          if (blood) {
            return {
              label: `${blood.label}’s ${gendered(to.gender, 'Husband', 'Wife', 'Spouse')}`,
              inverseLabel: `${gendered(to.gender, 'Husband', 'Wife', 'Spouse')}’s ${blood.inverseLabel}`,
              category: 'by-marriage',
            };
          }
        }
      }

      const hasOnlyStartSpouse = /^SU+D+$/.test(sig);
      if (hasOnlyStartSpouse && steps.length >= 2) {
        const firstStepTo = family.memberMap.get(steps[0].toId);
        if (firstStepTo) {
          const blood = classifyBloodKinship(family, firstStepTo, to);
          if (blood) {
            return {
              label: `Spouse’s ${blood.label}`,
              inverseLabel: `${blood.inverseLabel}’s ${gendered(from.gender, 'Husband', 'Wife', 'Spouse')}`,
              category: 'by-marriage',
            };
          }
        }
      }

      // Check for a plain descriptive possessive chain
      const chain = steps
        .map((s) => s.relationPhrase)
        .join('’s ');
      const capitalized = chain.charAt(0).toUpperCase() + chain.slice(1);
      return {
        label: capitalized,
        inverseLabel: `Connected (${steps.length} degrees)`,
        category: sig.includes('S') ? 'by-marriage' : 'collateral',
      };
    }
  }
}

/**
 * Finds the shortest path between two family members using Breadth-First Search (BFS)
 * across the undirected kinship graph (parent, child, and spouse edges).
 */
export function findShortestRelationship(
  family: NormalizedFamily,
  fromId: string,
  toId: string
): RelationshipResult | null {
  const from = family.memberMap.get(fromId);
  const to = family.memberMap.get(toId);
  if (!from || !to) return null;

  if (fromId === toId) {
    return {
      fromId,
      toId,
      connected: true,
      label: 'Self',
      inverseLabel: 'Self',
      category: 'self',
      degrees: 0,
      explanation: `${from.fullName} is the same individual.`,
      pathNodeIds: [fromId],
      pathEdgeIds: [],
      steps: [],
    };
  }

  const adj = buildAdjacency(family);
  const queue: string[] = [fromId];
  const visited = new Set<string>([fromId]);
  const prev = new Map<string, {parentId: string; edgeType: KinshipEdgeType; edgeId: string}>();

  let found = false;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === toId) {
      found = true;
      break;
    }
    const neighbors = adj.get(cur) ?? [];
    for (const n of neighbors) {
      if (visited.has(n.id)) continue;
      visited.add(n.id);
      prev.set(n.id, {parentId: cur, edgeType: n.edgeType, edgeId: n.edgeId});
      queue.push(n.id);
    }
  }

  if (!found) {
    return {
      fromId,
      toId,
      connected: false,
      label: 'No path found',
      inverseLabel: 'No path found',
      category: 'unrelated',
      degrees: -1,
      explanation: `No connecting lineage or marriage path links ${from.fullName} and ${to.fullName} in family.json.`,
      pathNodeIds: [fromId, toId],
      pathEdgeIds: [],
      steps: [],
    };
  }

  // Reconstruct shortest path
  const pathNodeIds: string[] = [];
  const pathEdgeIds: string[] = [];
  const steps: PathStep[] = [];
  let cursor = toId;
  while (cursor !== fromId) {
    const info = prev.get(cursor)!;
    const targetMember = family.memberMap.get(cursor)!;
    pathNodeIds.unshift(cursor);
    pathEdgeIds.unshift(info.edgeId);
    steps.unshift({
      fromId: info.parentId,
      toId: cursor,
      edgeType: info.edgeType,
      edgeId: info.edgeId,
      relationPhrase: stepPhrase(info.edgeType, targetMember),
    });
    cursor = info.parentId;
  }
  pathNodeIds.unshift(fromId);

  // If the shortest path uses zero spouse edges, prefer the exact LCA bloodline label.
  const hasSpouseHop = steps.some((s) => s.edgeType === 'spouse');
  const blood = !hasSpouseHop ? classifyBloodKinship(family, from, to) : null;

  if (blood) {
    const ancestorNames = blood.commonAncestorIds
      .map((id) => family.memberMap.get(id)?.firstName)
      .filter(Boolean)
      .join(' & ');
    const explanation =
      blood.category === 'direct-lineage'
        ? `${to.fullName} is ${from.fullName}’s ${blood.label.toLowerCase()} (${steps.length} ${steps.length === 1 ? 'step' : 'steps'} in direct lineage).`
        : `${to.fullName} is ${from.fullName}’s ${blood.label.toLowerCase()}${ancestorNames ? `, sharing common ancestor${blood.commonAncestorIds.length > 1 ? 's' : ''} ${ancestorNames}` : ''}.`;

    return {
      fromId,
      toId,
      connected: true,
      label: blood.label,
      inverseLabel: blood.inverseLabel,
      category: blood.category,
      degrees: steps.length,
      explanation,
      pathNodeIds,
      pathEdgeIds,
      steps,
      commonAncestorIds: blood.commonAncestorIds,
    };
  }

  const pattern = classifyByTraversalPattern(family, steps, from, to);
  const explanation = `${to.fullName} is ${from.fullName}’s ${pattern.label.toLowerCase()} via the shortest path of ${steps.length} ${steps.length === 1 ? 'degree' : 'degrees'}.`;

  return {
    fromId,
    toId,
    connected: true,
    label: pattern.label,
    inverseLabel: pattern.inverseLabel,
    category: pattern.category,
    degrees: steps.length,
    explanation,
    pathNodeIds,
    pathEdgeIds,
    steps,
  };
}

export interface DirectRelatives {
  parents: NormalizedMember[];
  spouses: Array<{member: NormalizedMember; type: string; startDate?: string; endDate?: string}>;
  children: NormalizedMember[];
  siblings: Array<{member: NormalizedMember; half: boolean}>;
}

export function getDirectRelatives(family: NormalizedFamily, memberId: string): DirectRelatives {
  const member = family.memberMap.get(memberId);
  if (!member) return {parents: [], spouses: [], children: [], siblings: []};

  const parents = member.parents
    .map((id) => family.memberMap.get(id))
    .filter((m): m is NormalizedMember => Boolean(m));

  const spouses = member.spouses
    .map((sp) => {
      const m = family.memberMap.get(sp.memberId);
      return m ? {member: m, type: sp.type, startDate: sp.startDate, endDate: sp.endDate} : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const children = member.children
    .map((id) => family.memberMap.get(id))
    .filter((m): m is NormalizedMember => Boolean(m));

  const siblingIds = new Set<string>();
  for (const p of parents) {
    for (const cId of p.children) {
      if (cId !== member.id) siblingIds.add(cId);
    }
  }
  const siblings = Array.from(siblingIds)
    .map((id) => family.memberMap.get(id))
    .filter((m): m is NormalizedMember => Boolean(m))
    .map((sib) => {
      const shared = sib.parents.filter((p) => member.parents.includes(p)).length;
      const half = parents.length >= 2 && sib.parents.length >= 2 && shared === 1;
      return {member: sib, half};
    });

  return {parents, spouses, children, siblings};
}
