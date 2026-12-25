import {RotateCcw, Upload, X} from 'lucide-react';
import {useRef, useState} from 'react';
import type {FamilyData, ValidationIssue} from '../types/family';
import {validateFamilyJson} from '../utils/validateFamily';

interface ImportJsonModalProps {
  isCustomLoaded: boolean;
  onClose: () => void;
  onApply: (data: FamilyData, sourceLabel: string, issues: ValidationIssue[]) => void;
  onRestoreDefault: () => void;
}

export function ImportJsonModal({
  isCustomLoaded,
  onClose,
  onApply,
  onRestoreDefault,
}: ImportJsonModalProps) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState<string>('pasted-family.json');
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    try {
      const content = await file.text();
      setText(content);
      setFileName(file.name);
      setParseError(null);
      setIssues([]);
    } catch {
      setParseError('Could not read the selected file.');
    }
  };

  const handleValidateAndLoad = () => {
    setParseError(null);
    setIssues([]);
    if (!text.trim()) {
      setParseError('Paste family.json content or choose a .json file first.');
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      setParseError(
        err instanceof Error ? `Invalid JSON syntax: ${err.message}` : 'Invalid JSON syntax.'
      );
      return;
    }

    const result = validateFamilyJson(parsed);
    if (!result.valid || !result.data) {
      setIssues(result.issues);
      return;
    }

    onApply(result.data, fileName, result.issues);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141a21]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-json-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white border border-[#dce2e8] rounded-xl shadow-[0_20px_50px_rgba(20,26,33,0.2)] flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#edf0f3]">
          <div>
            <h2 id="import-json-title" className="font-display text-lg font-semibold text-[#141a21]">
              Import family.json
            </h2>
            <p className="text-xs text-[#5a6674] mt-0.5">
              Upload or paste a file matching schema v0.1.0 to preview it interactively.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[#5a6674] hover:text-[#141a21] hover:bg-[#f4f6f8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#141a21] bg-[#f6f7f8] border border-[#dce2e8] hover:border-[#1f5a52] rounded-md transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Choose .json file
            </button>
            {isCustomLoaded && (
              <button
                type="button"
                onClick={() => {
                  onRestoreDefault();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#5a6674] hover:text-[#141a21] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore bundled family.json
              </button>
            )}
          </div>

          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setParseError(null);
            }}
            placeholder='{"schemaVersion": "0.1.0", "familyName": "...", "members": [...]}'
            spellCheck={false}
            className="w-full h-56 p-3.5 text-xs font-mono bg-[#f8f9fa] border border-[#dce2e8] rounded-md text-[#141a21] placeholder:text-[#7c8794] focus:outline-none focus:border-[#1f5a52] focus:bg-white resize-none"
          />

          {parseError && (
            <p className="text-xs text-[#b42318] font-medium">{parseError}</p>
          )}

          {issues.length > 0 && (
            <div className="bg-[#fef3f2] border border-[#fecdca] rounded-md p-3 space-y-1 max-h-36 overflow-y-auto">
              <div className="text-xs font-semibold text-[#b42318]">
                Validation failed ({issues.filter((i) => i.severity === 'error').length} errors)
              </div>
              <ul className="text-[11px] font-mono text-[#7a271a] space-y-1">
                {issues.map((issue, idx) => (
                  <li key={`${issue.path}-${idx}`}>
                    [{issue.severity}] {issue.path}: {issue.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[#edf0f3] bg-[#fafbfc] rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#394552] hover:text-[#141a21] rounded-md cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleValidateAndLoad}
            className="px-4 py-2 text-xs font-medium text-white bg-[#1f5a52] hover:bg-[#174640] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Validate & Render Tree
          </button>
        </div>
      </div>
    </div>
  );
}
