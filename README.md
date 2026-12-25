# Kinship — Family Tree Studio (v0.1)

A TypeScript and React.js family tree explorer powered by a single JSON source of truth (`family.json`). It renders an interactive genealogy graph with **React Flow (`@xyflow/react`)**, displays detailed member profiles on click, and establishes kinship between any two individuals using **shortest-path graph traversal (BFS)** combined with Lowest Common Ancestor (LCA) classification.

---

## Features in v0.1

- **Direct `family.json` import**: Reads `/family.json` directly at build/dev time with zero backend or database required.
- **Interactive React Flow canvas**: Pan, zoom, drag individual cards, reset layout, inspect the MiniMap, and use keyboard/mouse controls.
- **Custom generational layout engine**: Keeps spouses aligned horizontally on the same tier, supports multiple marriages (flanking the shared partner), and measures subtrees bottom-up to prevent overlaps.
- **Member detail drawer**: Click any node to view biography, vital dates, lifespan/age, birthplace, residence, occupation, archive notes, keywords, and clickable direct connections (parents, spouse/partners, siblings, half-siblings, children).
- **Shortest-path relationship finder**: Choose **Person A** and **Person B** (via the top toolbar or inside any member's detail drawer) to run undirected BFS, compute the minimum degree of separation, label the exact relationship (e.g., *Great-Grandfather*, *Half-Sister*, *First Cousin once removed*, *Sister-in-law*), list every traversal step, and highlight the exact path on the tree canvas.
- **In-app documentation & validation**: Dedicated **Members** directory, **JSON Schema** reference (with live validation, copy, and download), **Setup Guide**, and **Import JSON** modal to preview custom files in memory.

---

## Local Project Setup

### Prerequisites

- **Node.js** 20 or later
- **npm** 10 or later

### Quick Start

```bash
npm install
npm run dev
```

The development server runs at `http://localhost:3000`.

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite dev server on port 3000 |
| `npm run lint` | Runs strict TypeScript type checking (`tsc --noEmit`) |
| `npm run build` | Compiles production static bundle into `dist/` |
| `npm run preview` | Serves the production build locally for inspection |

---

## Repository Structure

```text
├── family.json                      # Source of truth for all family members & links
├── README.md                        # Setup guide and complete family.json specification
├── index.html                       # Document metadata and Google Fonts (Fraunces, Plus Jakarta Sans, JetBrains Mono)
├── package.json                     # Dependencies (React 19, Vite, Tailwind CSS, @xyflow/react, lucide-react)
├── vite.config.ts                   # Vite configuration with alias "@" -> repo root
└── src/
    ├── App.tsx                      # Root application shell, navigation, and dataset state
    ├── index.css                    # Tailwind CSS v4 theme tokens & React Flow styling overrides
    ├── main.tsx                     # React entry point
    ├── types/
    │   └── family.ts                # Strict TypeScript schema & traversal interfaces
    ├── utils/
    │   ├── validateFamily.ts        # Schema validator, cycle detector, reciprocal link reconciler, date utils
    │   ├── relationship.ts          # Undirected BFS shortest-path solver & LCA kinship classifier
    │   └── layoutTree.ts            # Couple-aware generational layout engine for React Flow
    └── components/
        ├── FamilyMemberNode.tsx     # Custom React Flow member card node with initials fallback
        ├── FamilyTreeCanvas.tsx     # React Flow viewport, Controls, MiniMap, and legend
        ├── RelationshipBar.tsx      # Search, Person A/B pickers, swap/clear, and path readout
        ├── MemberDetailDrawer.tsx   # Side inspector showing biography, vital records, and relatives
        ├── MembersDirectoryView.tsx # Filterable tabular directory of all members
        ├── JsonSchemaView.tsx       # Live validation report, schema tables, minimal snippet, JSON viewer
        ├── SetupGuideView.tsx       # Detailed interactive v0.1 setup and architecture guide
        └── ImportJsonModal.tsx      # Upload or paste a custom family.json file with validation
```

---

## `family.json` Schema Specification (v0.1.0)

`family.json` lives at the project root and is imported directly by `src/App.tsx`:

```ts
import defaultFamilyJson from '../family.json';
```

### Root Object

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `schemaVersion` | `string` | Recommended | Semantic schema version (currently `"0.1.0"`). |
| `familyName` | `string` | **Required** | Non-empty display name for the family tree. |
| `description` | `string` | Optional | Short overview of the lineage or dataset. |
| `lastUpdated` | `string` | Optional | Date of last edit (`YYYY-MM-DD`). |
| `rootMemberIds` | `string[]` | Optional | Preferred founder IDs placed left-to-right on Generation 1. |
| `members` | `FamilyMember[]` | **Required** | Non-empty array of family member objects. |

### `FamilyMember` Object

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | **Required** | Unique ID referenced by other members (e.g. `"m-001"`). |
| `firstName` | `string` | **Required** | Given name. |
| `lastName` | `string` | **Required** | Current or primary family surname. |
| `maidenName` | `string` | Optional | Birth surname if different from `lastName`. |
| `gender` | `"male" \| "female" \| "nonbinary" \| "unknown"` | Optional | Used to inflect kinship labels (defaults to `"unknown"`). |
| `birthDate` | `string` | Optional | ISO date (`YYYY-MM-DD`) or year (`YYYY`). Used for age, lifespan, and sibling order. |
| `deathDate` | `string` | Optional | ISO date (`YYYY-MM-DD`) or year (`YYYY`). Omit for living individuals. |
| `birthPlace` | `string` | Optional | City/country of birth. |
| `location` | `string` | Optional | Current or final city of residence. |
| `occupation` | `string` | Optional | Displayed as the third line on each React Flow node card. |
| `bio` | `string` | Optional | Short narrative displayed in the Member Detail Drawer. |
| `notes` | `string` | Optional | Archival references, sources, or research caveats. |
| `photoUrl` | `string` | Optional | Local path or HTTPS portrait URL. Falls back cleanly to a typographic initials monogram if missing or broken. |
| `parents` | `string[]` | Optional | Array of parent member IDs. |
| `spouses` | `SpouseLink[]` | Optional | Array of spouse/partner link objects. |
| `children` | `string[]` | Optional | Array of child member IDs. |
| `tags` | `string[]` | Optional | Keywords displayed inline in the Member Detail Drawer. |

### `SpouseLink` Object

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `memberId` | `string` | **Required** | ID of the partner in `members`. |
| `type` | `"married" \| "partner" \| "divorced" \| "separated" \| "widowed"` | Optional | Defaults to `"married"`. Divorced/separated links render dashed. |
| `startDate` | `string` | Optional | Union start date (`YYYY-MM-DD` or `YYYY`). |
| `endDate` | `string` | Optional | Union end date (`YYYY-MM-DD` or `YYYY`). |

### Validation & Reconciliation Rules

When loading `family.json` (either bundled or imported via the **Import JSON** modal), `validateFamilyJson()` enforces:

1. **Unique IDs**: Duplicate `id` values are rejected with an error.
2. **Referential Integrity**: Every ID listed in `parents`, `children`, or `spouses[].memberId` must exist in `members`, and no member may reference themselves.
3. **Acyclic Ancestry**: A 3-color DFS rejects cycles in `parent → child` links.
4. **Auto-Reconciled Reciprocal Links**: If only one side of a relationship is written (for example, Alice lists Bob as a parent, but Bob does not list Alice as a child), the validator emits a warning and `normalizeFamily()` mirrors the inverse edge automatically in memory.

### Minimal Valid Example

```json
{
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
}
```

---

## How Shortest-Path Relationship Traversal Works

`src/utils/relationship.ts` models the normalized family as an undirected graph containing three typed edges:

- `parent` (`U`) — child to parent
- `child` (`D`) — parent to child
- `spouse` (`S`) — horizontal partner link

When comparing **Person A** and **Person B**:

1. **Breadth-First Search (BFS)** runs from `fromId` to `toId`, guaranteeing the minimum number of edge hops (degrees of separation).
2. **Bloodline Paths (no `spouse` edge)**: Classified via **Lowest Common Ancestor (LCA)** so the exact relationship is returned—distinguishing direct ancestors/descendants (*Great-Grandfather*, *Granddaughter*), full vs. half-siblings, aunts/uncles, nieces/nephews, and *Nth Cousin X times removed*.
3. **Marriage / Blended Paths (contains `spouse` edge)**: Matched by edge signature (`SU` = parent-in-law, `DS` = child-in-law, `US` = stepparent, `SD` = stepchild, `SUD` / `UDS` = sibling-in-law, `UUDS` = aunt/uncle by marriage, etc.), with descriptive fallback chains for arbitrary multi-hop connections.
4. **Canvas Highlighting**: Both endpoint IDs (`pathNodeIds`) and edge IDs (`pathEdgeIds`) are passed into `buildFamilyGraph()`, lighting up the exact shortest path in forest-teal (`#1F5A52`), dimming unrelated members, and panning/zooming the camera to frame the path.

---

## Roadmap Beyond v0.1

- Inline visual editor for adding, editing, and deleting members directly from the canvas
- GEDCOM (`.ged`) import and export
- Optional cloud persistence or GitHub sync for collaborative family archiving
