import {Check, Copy, Download} from 'lucide-react';
import {useState} from 'react';
import type {FamilyData, ValidationIssue} from '../types/family';

interface JsonSchemaViewProps {
  rawData: FamilyData;
  sourceLabel: string;
  issues: ValidationIssue[];
}

const ROOT_FIELDS = [
  {name: 'schemaVersion', type: 'string', required: 'Recommended', desc: 'Semantic version of the schema format (e.g. "0.1.0").'},
  {name: 'familyName', type: 'string', required: 'Required', desc: 'Display title shown on the tree legend, directory, and header context.'},
  {name: 'description', type: 'string', required: 'Optional', desc: 'Short summary describing the lineage span or branch notes.'},
  {name: 'lastUpdated', type: 'ISO date', required: 'Optional', desc: 'Last edit timestamp in YYYY-MM-DD format.'},
  {name: 'rootMemberIds', type: 'string[]', required: 'Optional', desc: 'Preferred founder IDs ordered left-to-right on generation 1.'},
  {name: 'members', type: 'FamilyMember[]', required: 'Required', desc: 'Non-empty array of individual records.'},
];

const MEMBER_FIELDS = [
  {name: 'id', type: 'string', required: 'Required', desc: 'Unique identifier referenced by parents, spouses, and children (e.g. "m-001").'},
  {name: 'firstName', type: 'string', required: 'Required', desc: 'Given name.'},
  {name: 'lastName', type: 'string', required: 'Required', desc: 'Current or primary family surname.'},
  {name: 'maidenName', type: 'string', required: 'Optional', desc: 'Birth surname when distinct from lastName.'},
  {name: 'gender', type: '"male" | "female" | "nonbinary" | "unknown"', required: 'Optional', desc: 'Used to inflect relationship labels (e.g. Mother vs. Father). Defaults to "unknown".'},
  {name: 'birthDate', type: 'YYYY-MM-DD | YYYY', required: 'Optional', desc: 'Birth date for lifespan label, age calculation, and sibling ordering.'},
  {name: 'deathDate', type: 'YYYY-MM-DD | YYYY', required: 'Optional', desc: 'Omit for living individuals. Renders lifespan range when present.'},
  {name: 'birthPlace', type: 'string', required: 'Optional', desc: 'City/region of birth shown in the detail drawer.'},
  {name: 'location', type: 'string', required: 'Optional', desc: 'Current or final city of residence.'},
  {name: 'occupation', type: 'string', required: 'Optional', desc: 'Displayed as the third line on the React Flow member card.'},
  {name: 'bio', type: 'string', required: 'Optional', desc: 'Concise biographical narrative rendered in the member detail drawer.'},
  {name: 'notes', type: 'string', required: 'Optional', desc: 'Archival citations, ledger references, or research caveats.'},
  {name: 'photoUrl', type: 'string', required: 'Optional', desc: 'Relative path or HTTPS portrait URL. Automatically falls back to initials monogram if missing or broken.'},
  {name: 'parents', type: 'string[]', required: 'Optional', desc: 'Array of parent member IDs. One-sided links are auto-reconciled.'},
  {name: 'spouses', type: 'SpouseLink[]', required: 'Optional', desc: 'Array of partner links with type ("married" | "partner" | "divorced" | "separated" | "widowed") and optional startDate/endDate.'},
  {name: 'children', type: 'string[]', required: 'Optional', desc: 'Array of child member IDs. Reciprocal parent links are reconciled automatically.'},
  {name: 'tags', type: 'string[]', required: 'Optional', desc: 'Keywords displayed cleanly as inline text in the member drawer.'},
];

const MINIMAL_EXAMPLE = `{
  "schemaVersion": "0.1.0",
  "familyName": "The Rivera Family",
  "rootMemberIds": ["r-1", "r-2"],
  "members": [
    {
      "id": "r-1",
      "firstName": "Elena",
      "lastName": "Rivera",
      "gender": "female",
      "birthDate": "1955-03-10",
      "spouses": [{ "memberId": "r-2", "type": "married", "startDate": "1979-05-12" }],
      "children": ["r-3"]
    },
    {
      "id": "r-2",
      "firstName": "Mateo",
      "lastName": "Rivera",
      "gender": "male",
      "birthDate": "1953-08-22",
      "spouses": [{ "memberId": "r-1", "type": "married", "startDate": "1979-05-12" }],
      "children": ["r-3"]
    },
    {
      "id": "r-3",
      "firstName": "Sofia",
      "lastName": "Rivera",
      "gender": "female",
      "birthDate": "1984-11-04",
      "parents": ["r-1", "r-2"]
    }
  ]
}`;

export function JsonSchemaView({rawData, sourceLabel, issues}: JsonSchemaViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const formattedJson = JSON.stringify(rawData, null, 2);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const handleDownload = () => {
    const blob = new Blob([formattedJson], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'family.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  return (
    <main className="flex-1 overflow-y-auto bg-[#f6f7f8]">
      <div className="max-w-[1040px] mx-auto px-6 py-10 space-y-10">
        {/* Header */}
        <header className="space-y-2 border-b border-[#dce2e8] pb-6">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#141a21]">
            family.json Schema Reference
          </h1>
          <p className="text-sm text-[#4a5664] max-w-2xl leading-relaxed">
            Every node, edge, detail drawer record, and shortest-path traversal in Kinship v0.1 is
            driven directly from <span className="font-mono text-[#141a21]">family.json</span>.
            No database or backend is required.
          </p>
        </header>

        {/* Active Dataset Validation Status */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-[#141a21]">
              Active Dataset Validation
            </h2>
            <span className="text-xs text-[#5a6674] font-mono-num">
              Source: {sourceLabel} · {rawData.members.length} members · {errorCount} errors · {warningCount} warnings
            </span>
          </div>
          <div className="bg-white border border-[#dce2e8] rounded-lg px-5 py-4">
            {issues.length === 0 ? (
              <p className="text-sm text-[#1f5a52]">
                Valid schema — all member IDs are unique, references resolve cleanly, and no
                ancestry cycles exist.
              </p>
            ) : (
              <ul className="divide-y divide-[#edf0f3] text-xs">
                {issues.map((issue, idx) => (
                  <li key={`${issue.path}-${idx}`} className="py-2.5 flex items-start gap-3">
                    <span
                      className={`font-mono font-medium shrink-0 ${
                        issue.severity === 'error' ? 'text-[#b42318]' : 'text-[#9a6b32]'
                      }`}
                    >
                      {issue.severity}
                    </span>
                    <span className="font-mono text-[#5a6674] shrink-0">{issue.path}</span>
                    <span className="text-[#141a21]">{issue.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Root Fields Table */}
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#141a21]">
            01. Root Object Fields
          </h2>
          <SchemaTable rows={ROOT_FIELDS} />
        </section>

        {/* Member Fields Table */}
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#141a21]">
            02. Member Object Fields
          </h2>
          <SchemaTable rows={MEMBER_FIELDS} />
        </section>

        {/* Minimal Starter Snippet */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-[#141a21]">
              03. Minimal Valid Example
            </h2>
            <button
              type="button"
              onClick={() => handleCopy(MINIMAL_EXAMPLE, 'minimal')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141a21] bg-white border border-[#dce2e8] hover:border-[#1f5a52] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedId === 'minimal' ? <Check className="w-3.5 h-3.5 text-[#1f5a52]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedId === 'minimal' ? 'Copied' : 'Copy example'}
            </button>
          </div>
          <pre className="bg-[#141a21] text-[#e6edf3] rounded-lg p-5 overflow-x-auto text-xs font-mono leading-relaxed">
            {MINIMAL_EXAMPLE}
          </pre>
        </section>

        {/* Live Source Viewer */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#141a21]">
                04. Current Loaded JSON
              </h2>
              <p className="text-xs text-[#5a6674] mt-0.5">
                Inspect, copy, or export the exact JSON currently powering the React Flow tree.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy(formattedJson, 'active')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141a21] bg-white border border-[#dce2e8] hover:border-[#1f5a52] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedId === 'active' ? <Check className="w-3.5 h-3.5 text-[#1f5a52]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedId === 'active' ? 'Copied' : 'Copy JSON'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1f5a52] hover:bg-[#174640] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Download family.json
              </button>
            </div>
          </div>
          <pre className="bg-[#141a21] text-[#e6edf3] rounded-lg p-5 overflow-x-auto max-h-[520px] text-xs font-mono leading-relaxed">
            {formattedJson}
          </pre>
        </section>
      </div>
    </main>
  );
}

function SchemaTable({
  rows,
}: {
  rows: Array<{name: string; type: string; required: string; desc: string}>;
}) {
  return (
    <div className="bg-white border border-[#dce2e8] rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#dce2e8] bg-[#fafbfc] text-[11px] font-semibold text-[#5a6674]">
              <th className="py-3 pl-5 pr-3">Field</th>
              <th className="py-3 px-3">Type</th>
              <th className="py-3 px-3">Requirement</th>
              <th className="py-3 pl-3 pr-5">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#edf0f3]">
            {rows.map((r) => (
              <tr key={r.name} className="align-top">
                <td className="py-3 pl-5 pr-3 font-mono font-medium text-[#141a21] whitespace-nowrap">
                  {r.name}
                </td>
                <td className="py-3 px-3 font-mono text-[#1f5a52] whitespace-nowrap">
                  {r.type}
                </td>
                <td className="py-3 px-3 text-[#5a6674] whitespace-nowrap">{r.required}</td>
                <td className="py-3 pl-3 pr-5 text-[#394552] leading-relaxed">{r.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
