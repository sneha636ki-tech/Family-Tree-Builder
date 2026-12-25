import {Check, Copy} from 'lucide-react';
import {useState} from 'react';

const INSTALL_CMD = `npm install
npm run dev`;

const VERIFY_CMD = `npm run lint
npm run build
npm run preview`;

const FILE_TREE = `├── family.json                      # Source of truth for all family members & links
├── README.md                        # Complete setup & JSON schema documentation
├── index.html                       # Typography & document metadata
├── package.json                     # React 19, Vite, TypeScript, Tailwind, @xyflow/react
└── src/
    ├── App.tsx                      # Root workspace shell, view router, JSON import state
    ├── index.css                    # Tailwind tokens & React Flow canvas styling
    ├── types/
    │   └── family.ts                # Strict TypeScript interfaces for family.json
    ├── utils/
    │   ├── validateFamily.ts        # Runtime validator, reciprocal link reconciler, gen depth
    │   ├── relationship.ts          # Undirected BFS shortest-path solver & LCA classifier
    │   └── layoutTree.ts            # Generational couple-aware React Flow layout engine
    └── components/
        ├── FamilyMemberNode.tsx     # Custom React Flow member card node
        ├── FamilyTreeCanvas.tsx     # React Flow viewport, Controls, MiniMap, legend
        ├── RelationshipBar.tsx      # Search, Person A/B pickers, traversal result bar
        ├── MemberDetailDrawer.tsx   # Side inspector showing bio, vitals, direct relatives
        ├── MembersDirectoryView.tsx # Filterable tabular directory of all members
        ├── JsonSchemaView.tsx       # Live validation, field tables, JSON export/viewer
        ├── SetupGuideView.tsx       # This detailed v0.1 setup & architecture renderer
        └── ImportJsonModal.tsx      # Upload/paste custom family.json with live validation`;

const SIGNATURES = [
  {sig: 'U', path: 'parent', result: 'Father / Mother / Parent', category: 'Direct Lineage'},
  {sig: 'D', path: 'child', result: 'Son / Daughter / Child', category: 'Direct Lineage'},
  {sig: 'S', path: 'spouse', result: 'Husband / Wife / Spouse', category: 'By Marriage'},
  {sig: 'UU / DD', path: 'parent → parent / child → child', result: 'Grandparent / Grandchild', category: 'Direct Lineage'},
  {sig: 'UD', path: 'parent → child', result: 'Brother / Sister (or Half-Sibling via LCA)', category: 'Blood Relative'},
  {sig: 'UUD / UDD', path: 'parent → parent → child', result: 'Uncle / Aunt · Nephew / Niece', category: 'Blood Relative'},
  {sig: 'UUG...D', path: 'k steps up, m steps down', result: 'Nth Cousin (|k−m| times removed)', category: 'Blood Relative'},
  {sig: 'SU / DS', path: 'spouse → parent / child → spouse', result: 'Parent-in-law / Child-in-law', category: 'By Marriage'},
  {sig: 'US / SD', path: 'parent → spouse / spouse → child', result: 'Stepparent / Stepchild', category: 'Blended Family'},
  {sig: 'SUD / UDS', path: 'spouse → parent → child', result: 'Brother-in-law / Sister-in-law', category: 'By Marriage'},
];

const PIPELINE_STEPS = [
  {
    num: '01',
    title: 'Import family.json',
    detail:
      'App.tsx imports the root family.json bundle statically at compile time via Vite JSON bundling. Users can also temporarily load a local .json file via the Import JSON modal without modifying the repository.',
  },
  {
    num: '02',
    title: 'Validate Schema & Graph Integrity',
    detail:
      'validateFamilyJson() checks required root/member fields, duplicate IDs, dangling foreign references, and runs a 3-color DFS cycle detector across parent→child links to guarantee an acyclic ancestry DAG.',
  },
  {
    num: '03',
    title: 'Reconcile Reciprocal Edges',
    detail:
      'If member A lists B as a parent without B listing A as a child (or one-sided spouse records), normalizeFamily() warns in the Schema view and automatically mirrors the inverse edge in memory so traversal is never broken.',
  },
  {
    num: '04',
    title: 'Assign Generations',
    detail:
      'Longest-path depth computes each member’s generational row starting at Generation 1 for root founders. Married-in partners without recorded parents are aligned horizontally to their spouse’s generation.',
  },
  {
    num: '05',
    title: 'Measure Subtrees & Render React Flow',
    detail:
      'buildFamilyGraph() flanks shared partners horizontally (supporting multiple marriages), measures child subtrees bottom-up to prevent overlaps, and emits typed React Flow nodes plus straight spouse edges and smoothstep lineage edges.',
  },
  {
    num: '06',
    title: 'Shortest-Path BFS & LCA Classification',
    detail:
      'findShortestRelationship() performs Breadth-First Search over the undirected graph (parent, child, spouse) to guarantee minimum degrees of separation, then uses Lowest Common Ancestor (LCA) for exact blood kinship labels or traversal signatures for in-laws and step-family.',
  },
];

export function SetupGuideView() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <main className="flex-1 overflow-y-auto bg-[#f6f7f8]">
      <div className="max-w-[1040px] mx-auto px-6 py-10 space-y-12">
        {/* Intro Header */}
        <header className="space-y-2 border-b border-[#dce2e8] pb-6">
          <div className="text-xs font-mono-num text-[#1f5a52]">Version 0.1 · Documentation</div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#141a21]">
            Project Setup & Architecture Guide
          </h1>
          <p className="text-sm text-[#4a5664] max-w-2xl leading-relaxed">
            A complete reference for running Kinship locally, understanding how{' '}
            <span className="font-mono text-[#141a21]">family.json</span> is compiled into an
            interactive React Flow canvas, and extending the shortest-path relationship engine.
          </p>
        </header>

        {/* Prerequisites & Commands */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#141a21]">
                01. Install & Run Locally
              </h2>
              <CopyBtn active={copiedKey === 'install'} onClick={() => copy(INSTALL_CMD, 'install')} />
            </div>
            <p className="text-xs text-[#5a6674] leading-relaxed">
              Requires Node.js 20+ and npm. The development server starts on port 3000 with Vite
              serving the bundled <span className="font-mono">family.json</span> directly.
            </p>
            <pre className="bg-[#141a21] text-[#e6edf3] rounded-lg p-4 text-xs font-mono leading-relaxed">
              {INSTALL_CMD}
            </pre>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#141a21]">
                02. Type Check & Build
              </h2>
              <CopyBtn active={copiedKey === 'verify'} onClick={() => copy(VERIFY_CMD, 'verify')} />
            </div>
            <p className="text-xs text-[#5a6674] leading-relaxed">
              Run strict TypeScript checks before producing a static production bundle into{' '}
              <span className="font-mono">dist/</span> that can be deployed to any static host.
            </p>
            <pre className="bg-[#141a21] text-[#e6edf3] rounded-lg p-4 text-xs font-mono leading-relaxed">
              {VERIFY_CMD}
            </pre>
          </div>
        </section>

        {/* Rendering Pipeline */}
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#141a21]">
              03. Rendering & Traversal Pipeline
            </h2>
            <p className="text-sm text-[#5a6674]">
              Every view stays deterministic and derived purely from the active JSON dataset.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PIPELINE_STEPS.map((step) => (
              <div
                key={step.num}
                className="bg-white border border-[#dce2e8] rounded-lg p-5 space-y-2"
              >
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono-num text-xs font-medium text-[#1f5a52]">
                    {step.num}
                  </span>
                  <h3 className="text-sm font-semibold text-[#141a21]">{step.title}</h3>
                </div>
                <p className="text-xs text-[#4a5664] leading-relaxed">{step.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Project File Structure */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#141a21]">
              04. Repository Layout
            </h2>
            <CopyBtn active={copiedKey === 'tree'} onClick={() => copy(FILE_TREE, 'tree')} />
          </div>
          <pre className="bg-[#141a21] text-[#e6edf3] rounded-lg p-5 overflow-x-auto text-xs font-mono leading-relaxed">
            {FILE_TREE}
          </pre>
        </section>

        {/* Shortest-Path Signature Table */}
        <section className="space-y-3">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#141a21]">
              05. Shortest-Path Kinship Classification
            </h2>
            <p className="text-sm text-[#5a6674]">
              BFS explores parent (<span className="font-mono text-[#141a21]">U</span>), child (
              <span className="font-mono text-[#141a21]">D</span>), and spouse (
              <span className="font-mono text-[#141a21]">S</span>) edges uniformly. Pure bloodline
              paths resolve through Lowest Common Ancestor; marriage-crossing paths resolve via
              signature lookup and possessive fallback.
            </p>
          </div>
          <div className="bg-white border border-[#dce2e8] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#dce2e8] bg-[#fafbfc] text-[11px] font-semibold text-[#5a6674]">
                    <th className="py-3 pl-5 pr-3">Signature</th>
                    <th className="py-3 px-3">Edge Sequence</th>
                    <th className="py-3 px-3">Resolved Kinship Label</th>
                    <th className="py-3 pl-3 pr-5">Category</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf0f3]">
                  {SIGNATURES.map((row) => (
                    <tr key={row.sig}>
                      <td className="py-2.5 pl-5 pr-3 font-mono font-medium text-[#1f5a52] whitespace-nowrap">
                        {row.sig}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#5a6674] whitespace-nowrap">
                        {row.path}
                      </td>
                      <td className="py-2.5 px-3 text-[#141a21]">{row.result}</td>
                      <td className="py-2.5 pl-3 pr-5 text-[#5a6674] whitespace-nowrap">
                        {row.category}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Version 0.1 Scope & Next Steps */}
        <section className="space-y-3 border-t border-[#dce2e8] pt-8">
          <h2 className="font-display text-2xl font-semibold text-[#141a21]">
            06. Version 0.1 Scope & Extending
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-xs text-[#394552] leading-relaxed">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[#141a21]">Included in v0.1</h3>
              <ul className="space-y-1.5 list-disc pl-4">
                <li>Direct static import of root <span className="font-mono">family.json</span></li>
                <li>Interactive React Flow canvas with pan, zoom, drag, MiniMap, and Controls</li>
                <li>Custom generational layout pairing spouses and handling remarriages</li>
                <li>Member detail drawer with biography, vital records, and clickable relatives</li>
                <li>BFS shortest-path finder highlighting exact edges and nodes on the tree</li>
                <li>Live JSON schema validator, directory table, import/export modal, and README</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[#141a21]">How to Customize Your Tree</h3>
              <ul className="space-y-1.5 list-disc pl-4">
                <li>Edit <span className="font-mono">/family.json</span> directly and save to update the bundled tree</li>
                <li>Or click <span className="font-medium text-[#141a21]">Import JSON</span> in the top bar to preview another JSON file safely in memory</li>
                <li>Add <span className="font-mono">photoUrl</span> fields to display portraits with automatic initials fallback</li>
                <li>Planned post-v0.1 additions: inline visual node editor, GEDCOM import/export, and persistent cloud storage</li>
              </ul>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function CopyBtn({active, onClick}: {active: boolean; onClick: () => void}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-[#394552] hover:text-[#141a21] bg-white border border-[#dce2e8] hover:border-[#1f5a52] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
    >
      {active ? <Check className="w-3 h-3 text-[#1f5a52]" /> : <Copy className="w-3 h-3" />}
      {active ? 'Copied' : 'Copy'}
    </button>
  );
}
