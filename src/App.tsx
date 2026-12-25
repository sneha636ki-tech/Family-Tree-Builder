/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useMemo, useState} from 'react';
import defaultFamilyJson from '../family.json';
import {FamilyTreeCanvas} from './components/FamilyTreeCanvas';
import {ImportJsonModal} from './components/ImportJsonModal';
import {JsonSchemaView} from './components/JsonSchemaView';
import {MemberDetailDrawer} from './components/MemberDetailDrawer';
import {MembersDirectoryView} from './components/MembersDirectoryView';
import {RelationshipBar} from './components/RelationshipBar';
import {SetupGuideView} from './components/SetupGuideView';
import type {FamilyData, ValidationIssue} from './types/family';
import {findShortestRelationship} from './utils/relationship';
import {normalizeFamily, validateFamilyJson} from './utils/validateFamily';

type AppView = 'tree' | 'members' | 'schema' | 'setup';

const INITIAL_VALIDATION = validateFamilyJson(defaultFamilyJson);
const INITIAL_DATA: FamilyData = INITIAL_VALIDATION.data ?? (defaultFamilyJson as unknown as FamilyData);

const NAV_ITEMS: Array<{id: AppView; label: string}> = [
  {id: 'tree', label: 'Family Tree'},
  {id: 'members', label: 'Members'},
  {id: 'schema', label: 'JSON Schema'},
  {id: 'setup', label: 'Setup Guide'},
];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('tree');
  const [rawData, setRawData] = useState<FamilyData>(INITIAL_DATA);
  const [sourceLabel, setSourceLabel] = useState<string>('family.json (bundled)');
  const [issues, setIssues] = useState<ValidationIssue[]>(INITIAL_VALIDATION.issues);
  const [isCustomLoaded, setIsCustomLoaded] = useState(false);

  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [pathFromId, setPathFromId] = useState<string | null>(null);
  const [pathToId, setPathToId] = useState<string | null>(null);
  const [layoutNonce, setLayoutNonce] = useState(0);
  const [importOpen, setImportOpen] = useState(false);

  const family = useMemo(() => normalizeFamily(rawData), [rawData]);

  const selectedMember = selectedMemberId ? family.memberMap.get(selectedMemberId) ?? null : null;

  const relationship = useMemo(() => {
    if (!pathFromId || !pathToId) return null;
    return findShortestRelationship(family, pathFromId, pathToId);
  }, [family, pathFromId, pathToId]);

  const handleApplyJson = (data: FamilyData, label: string, nextIssues: ValidationIssue[]) => {
    setRawData(data);
    setSourceLabel(label);
    setIssues(nextIssues);
    setIsCustomLoaded(true);
    setSelectedMemberId(null);
    setPathFromId(null);
    setPathToId(null);
    setLayoutNonce((n) => n + 1);
    setActiveView('tree');
  };

  const handleRestoreDefault = () => {
    setRawData(INITIAL_DATA);
    setSourceLabel('family.json (bundled)');
    setIssues(INITIAL_VALIDATION.issues);
    setIsCustomLoaded(false);
    setSelectedMemberId(null);
    setPathFromId(null);
    setPathToId(null);
    setLayoutNonce((n) => n + 1);
  };

  const handleSwap = () => {
    setPathFromId(pathToId);
    setPathToId(pathFromId);
  };

  const handleInspectInTree = (id: string) => {
    setSelectedMemberId(id);
    setActiveView('tree');
  };

  const handleComparePair = (fromId: string, toId: string) => {
    setPathFromId(fromId);
    setPathToId(toId);
    setSelectedMemberId(toId);
    setActiveView('tree');
  };

  return (
    <div className="h-screen flex flex-col bg-[#f6f7f8] text-[#141a21] overflow-hidden">
      {/* Three-Zone Top Bar Contract */}
      <header className="h-14 shrink-0 bg-white border-b border-[#dce2e8] px-4 md:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => setActiveView('tree')}
          className="font-display text-xl font-semibold tracking-tight text-[#141a21] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1f5a52] rounded-sm"
        >
          Kinship
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-5 md:gap-7 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`relative py-1 text-xs md:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1f5a52] rounded-sm ${
                  active
                    ? 'text-[#1f5a52]'
                    : 'text-[#5a6674] hover:text-[#141a21]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-[#1f5a52]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="px-4 py-2 text-xs font-medium text-white bg-[#1f5a52] hover:bg-[#174640] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5a52]"
          >
            Import JSON
          </button>
        </div>
      </header>

      {/* Active Workspace View */}
      {activeView === 'tree' && (
        <div className="flex-1 flex flex-col min-h-0">
          <RelationshipBar
            family={family}
            pathFromId={pathFromId}
            pathToId={pathToId}
            relationship={relationship}
            onChangeFrom={setPathFromId}
            onChangeTo={setPathToId}
            onSwap={handleSwap}
            onClearPath={() => {
              setPathFromId(null);
              setPathToId(null);
            }}
            onSelectMember={(id) => setSelectedMemberId(id)}
            onResetLayout={() => setLayoutNonce((n) => n + 1)}
          />
          <div className="flex-1 flex min-h-0 relative">
            <FamilyTreeCanvas
              family={family}
              selectedMemberId={selectedMemberId}
              pathFromId={pathFromId}
              pathToId={pathToId}
              relationship={relationship}
              layoutNonce={layoutNonce}
              onSelectMember={(id) => setSelectedMemberId(id)}
            />
            {selectedMember && (
              <MemberDetailDrawer
                family={family}
                member={selectedMember}
                pathFromId={pathFromId}
                pathToId={pathToId}
                onClose={() => setSelectedMemberId(null)}
                onSelectMember={(id) => setSelectedMemberId(id)}
                onSetPathFrom={(id) => setPathFromId(id)}
                onSetPathTo={(id) => setPathToId(id)}
              />
            )}
          </div>
        </div>
      )}

      {activeView === 'members' && (
        <MembersDirectoryView
          family={family}
          onInspectInTree={handleInspectInTree}
          onComparePair={handleComparePair}
        />
      )}

      {activeView === 'schema' && (
        <JsonSchemaView
          rawData={rawData}
          sourceLabel={sourceLabel}
          issues={issues}
        />
      )}

      {activeView === 'setup' && <SetupGuideView />}

      {importOpen && (
        <ImportJsonModal
          isCustomLoaded={isCustomLoaded}
          onClose={() => setImportOpen(false)}
          onApply={handleApplyJson}
          onRestoreDefault={handleRestoreDefault}
        />
      )}
    </div>
  );
}
