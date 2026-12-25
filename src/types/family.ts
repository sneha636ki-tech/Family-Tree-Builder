export type Gender = 'male' | 'female' | 'nonbinary' | 'unknown';

export type SpouseRelationType = 'married' | 'partner' | 'divorced' | 'separated' | 'widowed';

export interface SpouseLink {
  memberId: string;
  type: SpouseRelationType;
  startDate?: string;
  endDate?: string;
}

export interface FamilyMember {
  id: string;
  firstName: string;
  lastName: string;
  maidenName?: string;
  gender?: Gender;
  birthDate?: string;
  deathDate?: string;
  birthPlace?: string;
  location?: string;
  occupation?: string;
  bio?: string;
  notes?: string;
  photoUrl?: string;
  parents?: string[];
  spouses?: SpouseLink[];
  children?: string[];
  tags?: string[];
}

export interface FamilyData {
  schemaVersion: string;
  familyName: string;
  description?: string;
  lastUpdated?: string;
  rootMemberIds?: string[];
  members: FamilyMember[];
}

export interface NormalizedMember extends FamilyMember {
  gender: Gender;
  parents: string[];
  spouses: SpouseLink[];
  children: string[];
  tags: string[];
  fullName: string;
  initials: string;
  generation: number;
}

export interface NormalizedFamily {
  meta: Omit<FamilyData, 'members'>;
  members: NormalizedMember[];
  memberMap: Map<string, NormalizedMember>;
  maxGeneration: number;
}

export type ValidationSeverity = 'error' | 'warning';

export interface ValidationIssue {
  severity: ValidationSeverity;
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  data?: FamilyData;
  issues: ValidationIssue[];
}

export type KinshipEdgeType = 'parent' | 'child' | 'spouse';

export interface PathStep {
  fromId: string;
  toId: string;
  edgeType: KinshipEdgeType;
  edgeId: string;
  /** Human phrase describing `from` relative to `to`, or traversal direction */
  relationPhrase: string;
}

export type RelationshipCategory =
  | 'self'
  | 'direct-lineage'
  | 'collateral'
  | 'by-marriage'
  | 'blended'
  | 'unrelated';

export interface RelationshipResult {
  fromId: string;
  toId: string;
  connected: boolean;
  label: string;
  inverseLabel: string;
  category: RelationshipCategory;
  degrees: number;
  explanation: string;
  pathNodeIds: string[];
  pathEdgeIds: string[];
  steps: PathStep[];
  commonAncestorIds?: string[];
}
