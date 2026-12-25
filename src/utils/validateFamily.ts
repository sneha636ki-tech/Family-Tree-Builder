import type {
  FamilyData,
  FamilyMember,
  Gender,
  NormalizedFamily,
  NormalizedMember,
  SpouseLink,
  SpouseRelationType,
  ValidationIssue,
  ValidationResult,
} from '../types/family';

const VALID_GENDERS: Gender[] = ['male', 'female', 'nonbinary', 'unknown'];
const VALID_SPOUSE_TYPES: SpouseRelationType[] = [
  'married',
  'partner',
  'divorced',
  'separated',
  'widowed',
];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validates raw parsed JSON against the Kinship family.json v0.1 schema.
 * Checks structural types, unique IDs, dangling references, parent-child cycles,
 * and flags one-sided links as warnings (automatically reconciled during normalization).
 */
export function validateFamilyJson(raw: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!isObject(raw)) {
    return {
      valid: false,
      issues: [{severity: 'error', path: '$', message: 'Root value must be a JSON object.'}],
    };
  }

  if (typeof raw.familyName !== 'string' || !raw.familyName.trim()) {
    issues.push({
      severity: 'error',
      path: 'familyName',
      message: 'Required non-empty string "familyName" is missing.',
    });
  }

  if (typeof raw.schemaVersion !== 'string' || !raw.schemaVersion.trim()) {
    issues.push({
      severity: 'warning',
      path: 'schemaVersion',
      message: 'Recommended field "schemaVersion" is missing (e.g. "0.1.0").',
    });
  }

  if (!Array.isArray(raw.members) || raw.members.length === 0) {
    issues.push({
      severity: 'error',
      path: 'members',
      message: 'Required non-empty array "members" is missing.',
    });
    return {valid: false, issues};
  }

  const seenIds = new Set<string>();
  const validMembers: FamilyMember[] = [];

  raw.members.forEach((entry, index) => {
    const base = `members[${index}]`;
    if (!isObject(entry)) {
      issues.push({severity: 'error', path: base, message: 'Each member must be an object.'});
      return;
    }

    if (typeof entry.id !== 'string' || !entry.id.trim()) {
      issues.push({severity: 'error', path: `${base}.id`, message: 'Member "id" must be a non-empty string.'});
      return;
    }

    if (seenIds.has(entry.id)) {
      issues.push({severity: 'error', path: `${base}.id`, message: `Duplicate member id "${entry.id}".`});
      return;
    }
    seenIds.add(entry.id);

    if (typeof entry.firstName !== 'string' || !entry.firstName.trim()) {
      issues.push({
        severity: 'error',
        path: `${base}.firstName`,
        message: `Member "${entry.id}" requires a non-empty "firstName".`,
      });
    }

    if (typeof entry.lastName !== 'string' || !entry.lastName.trim()) {
      issues.push({
        severity: 'error',
        path: `${base}.lastName`,
        message: `Member "${entry.id}" requires a non-empty "lastName".`,
      });
    }

    if (entry.gender !== undefined && !VALID_GENDERS.includes(entry.gender as Gender)) {
      issues.push({
        severity: 'warning',
        path: `${base}.gender`,
        message: `Unknown gender "${String(entry.gender)}". Expected one of: ${VALID_GENDERS.join(', ')}.`,
      });
    }

    if (entry.parents !== undefined && !Array.isArray(entry.parents)) {
      issues.push({severity: 'error', path: `${base}.parents`, message: '"parents" must be an array of member IDs.'});
    }

    if (entry.children !== undefined && !Array.isArray(entry.children)) {
      issues.push({severity: 'error', path: `${base}.children`, message: '"children" must be an array of member IDs.'});
    }

    if (entry.spouses !== undefined) {
      if (!Array.isArray(entry.spouses)) {
        issues.push({severity: 'error', path: `${base}.spouses`, message: '"spouses" must be an array of SpouseLink objects.'});
      } else {
        entry.spouses.forEach((sp, spIdx) => {
          if (!isObject(sp) || typeof sp.memberId !== 'string' || !sp.memberId.trim()) {
            issues.push({
              severity: 'error',
              path: `${base}.spouses[${spIdx}]`,
              message: 'Each spouse entry must be an object with a valid "memberId".',
            });
          } else if (sp.type !== undefined && !VALID_SPOUSE_TYPES.includes(sp.type as SpouseRelationType)) {
            issues.push({
              severity: 'warning',
              path: `${base}.spouses[${spIdx}].type`,
              message: `Unknown spouse type "${String(sp.type)}". Defaulting to "married".`,
            });
          }
        });
      }
    }

    validMembers.push(entry as unknown as FamilyMember);
  });

  // Reference integrity checks
  const byId = new Map<string, FamilyMember>(validMembers.map((m) => [m.id, m]));
  for (const member of validMembers) {
    for (const parentId of member.parents ?? []) {
      if (parentId === member.id) {
        issues.push({severity: 'error', path: `members.${member.id}.parents`, message: 'A member cannot be their own parent.'});
      } else if (!byId.has(parentId)) {
        issues.push({severity: 'error', path: `members.${member.id}.parents`, message: `Referenced parent id "${parentId}" does not exist.`});
      } else {
        const parent = byId.get(parentId)!;
        if (!(parent.children ?? []).includes(member.id)) {
          issues.push({
            severity: 'warning',
            path: `members.${parentId}.children`,
            message: `One-sided link: "${member.id}" lists "${parentId}" as parent, but reciprocal child link is missing (auto-reconciled).`,
          });
        }
      }
    }

    for (const childId of member.children ?? []) {
      if (childId === member.id) {
        issues.push({severity: 'error', path: `members.${member.id}.children`, message: 'A member cannot be their own child.'});
      } else if (!byId.has(childId)) {
        issues.push({severity: 'error', path: `members.${member.id}.children`, message: `Referenced child id "${childId}" does not exist.`});
      } else {
        const child = byId.get(childId)!;
        if (!(child.parents ?? []).includes(member.id)) {
          issues.push({
            severity: 'warning',
            path: `members.${childId}.parents`,
            message: `One-sided link: "${member.id}" lists "${childId}" as child, but reciprocal parent link is missing (auto-reconciled).`,
          });
        }
      }
    }

    for (const sp of member.spouses ?? []) {
      if (sp.memberId === member.id) {
        issues.push({severity: 'error', path: `members.${member.id}.spouses`, message: 'A member cannot be partnered with themselves.'});
      } else if (!byId.has(sp.memberId)) {
        issues.push({severity: 'error', path: `members.${member.id}.spouses`, message: `Referenced spouse id "${sp.memberId}" does not exist.`});
      } else {
        const partner = byId.get(sp.memberId)!;
        if (!(partner.spouses ?? []).some((p) => p.memberId === member.id)) {
          issues.push({
            severity: 'warning',
            path: `members.${sp.memberId}.spouses`,
            message: `One-sided link: "${member.id}" lists "${sp.memberId}" as spouse, but reciprocal link is missing (auto-reconciled).`,
          });
        }
      }
    }
  }

  // Detect cycles in parent -> child directed graph
  const state = new Map<string, 0 | 1 | 2>();
  const hasCycle = (id: string): boolean => {
    state.set(id, 1);
    const m = byId.get(id);
    for (const childId of m?.children ?? []) {
      if (!byId.has(childId)) continue;
      const s = state.get(childId) ?? 0;
      if (s === 1) return true;
      if (s === 0 && hasCycle(childId)) return true;
    }
    state.set(id, 2);
    return false;
  };
  for (const m of validMembers) {
    if ((state.get(m.id) ?? 0) === 0 && hasCycle(m.id)) {
      issues.push({
        severity: 'error',
        path: 'members',
        message: 'A cycle was detected in parent-child relationships. Ancestry trees must be acyclic.',
      });
      break;
    }
  }

  const hasErrors = issues.some((i) => i.severity === 'error');
  if (hasErrors) {
    return {valid: false, issues};
  }

  return {
    valid: true,
    data: raw as unknown as FamilyData,
    issues,
  };
}

/**
 * Reconciles reciprocal parent/child/spouse links and computes a consistent
 * generation index (0 = earliest ancestor generation) for every member.
 */
export function normalizeFamily(raw: FamilyData): NormalizedFamily {
  const memberMap = new Map<string, NormalizedMember>();

  for (const m of raw.members) {
    const fullName = `${m.firstName} ${m.lastName}`.trim();
    const initials = `${m.firstName[0] ?? ''}${m.lastName[0] ?? ''}`.toUpperCase();
    memberMap.set(m.id, {
      ...m,
      gender: m.gender && VALID_GENDERS.includes(m.gender) ? m.gender : 'unknown',
      parents: [...new Set(m.parents ?? [])],
      children: [...new Set(m.children ?? [])],
      spouses: (m.spouses ?? []).map((s) => ({
        ...s,
        type: s.type && VALID_SPOUSE_TYPES.includes(s.type) ? s.type : 'married',
      })),
      tags: [...(m.tags ?? [])],
      fullName,
      initials,
      generation: 0,
    });
  }

  // Reconcile reciprocal parent <-> child links
  for (const m of memberMap.values()) {
    for (const pId of m.parents) {
      const parent = memberMap.get(pId);
      if (parent && !parent.children.includes(m.id)) {
        parent.children.push(m.id);
      }
    }
    for (const cId of m.children) {
      const child = memberMap.get(cId);
      if (child && !child.parents.includes(m.id)) {
        child.parents.push(m.id);
      }
    }
    for (const sp of m.spouses) {
      const partner = memberMap.get(sp.memberId);
      if (partner && !partner.spouses.some((s) => s.memberId === m.id)) {
        const mirror: SpouseLink = {
          memberId: m.id,
          type: sp.type,
          startDate: sp.startDate,
          endDate: sp.endDate,
        };
        partner.spouses.push(mirror);
      }
    }
  }

  // Assign generations via longest-path from roots + spouse alignment propagation
  const gen = new Map<string, number>();
  const computeDepth = (id: string, visiting = new Set<string>()): number => {
    if (gen.has(id)) return gen.get(id)!;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const m = memberMap.get(id);
    if (!m || m.parents.length === 0) {
      gen.set(id, 0);
      return 0;
    }
    let maxParent = 0;
    for (const pId of m.parents) {
      if (memberMap.has(pId)) {
        maxParent = Math.max(maxParent, computeDepth(pId, visiting) + 1);
      }
    }
    gen.set(id, maxParent);
    return maxParent;
  };

  for (const id of memberMap.keys()) {
    computeDepth(id);
  }

  // Align married-in roots (people with no parents who are spouses of someone with parents)
  // to the generation of their spouse/children so partners share the same horizontal tier.
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (const m of memberMap.values()) {
      const cur = gen.get(m.id) ?? 0;
      if (m.parents.length === 0) {
        let best = cur;
        for (const sp of m.spouses) {
          const spGen = gen.get(sp.memberId);
          if (spGen !== undefined && spGen > best) {
            best = spGen;
          }
        }
        if (m.spouses.length === 0 && m.children.length > 0) {
          const minChild = Math.min(...m.children.map((c) => gen.get(c) ?? 1));
          best = Math.max(best, minChild - 1);
        }
        if (best !== cur) {
          gen.set(m.id, best);
          changed = true;
        }
      }
      // Ensure children are always strictly below parents
      for (const cId of m.children) {
        const cGen = gen.get(cId) ?? 0;
        if (cGen <= (gen.get(m.id) ?? 0)) {
          gen.set(cId, (gen.get(m.id) ?? 0) + 1);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  let maxGeneration = 0;
  for (const m of memberMap.values()) {
    m.generation = gen.get(m.id) ?? 0;
    if (m.generation > maxGeneration) maxGeneration = m.generation;
  }

  const {members: _ignored, ...meta} = raw;
  return {
    meta,
    members: Array.from(memberMap.values()),
    memberMap,
    maxGeneration,
  };
}

export function extractYear(date?: string): string {
  if (!date) return '';
  const match = date.match(/^(\d{4})/);
  return match ? match[1] : date;
}

export function formatLifespan(member: Pick<FamilyMember, 'birthDate' | 'deathDate'>): string {
  const born = extractYear(member.birthDate);
  const died = extractYear(member.deathDate);
  if (born && died) return `${born}–${died}`;
  if (born) return `b. ${born}`;
  if (died) return `d. ${died}`;
  return 'Dates unknown';
}

export function calculateAge(member: Pick<FamilyMember, 'birthDate' | 'deathDate'>): string | null {
  if (!member.birthDate) return null;
  const startYear = Number(extractYear(member.birthDate));
  if (!Number.isFinite(startYear)) return null;
  const endDate = member.deathDate ? new Date(member.deathDate) : new Date();
  const startDate = new Date(member.birthDate);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    const endYear = member.deathDate ? Number(extractYear(member.deathDate)) : new Date().getFullYear();
    return Number.isFinite(endYear) ? `${endYear - startYear}` : null;
  }
  let age = endDate.getFullYear() - startDate.getFullYear();
  const mDiff = endDate.getMonth() - startDate.getMonth();
  if (mDiff < 0 || (mDiff === 0 && endDate.getDate() < startDate.getDate())) {
    age--;
  }
  return age >= 0 ? `${age}` : null;
}

export function formatFullDate(date?: string): string {
  if (!date) return 'Unknown';
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
