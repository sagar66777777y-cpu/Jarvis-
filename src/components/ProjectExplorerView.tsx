import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Search } from 'lucide-react';
import { ProjectFile } from '../data/androidProject';

interface ProjectExplorerViewProps {
  files: ProjectFile[];
  selectedPath: string;
  onSelectPath: (path: string) => void;
  onDownloadZip: () => void;
}

export const ProjectExplorerView: React.FC<ProjectExplorerViewProps> = ({
  files,
  selectedPath,
  onSelectPath,
  onDownloadZip,
}) => {
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) =>
        f.path.toLowerCase().includes(q) ||
        f.group.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q),
    );
  }, [files, query]);

  const groups = useMemo(() => {
    const order: ProjectFile['group'][] = [
      'Kotlin UI',
      'Kotlin Core',
      'Services & Tools',
      'Manifest & Res',
      'Gradle',
    ];
    return order
      .map((group) => ({
        group,
        items: filtered.filter((f) => f.group === group),
      }))
      .filter((entry) => entry.items.length > 0);
  }, [filtered]);

  const activeFile = files.find((f) => f.path === selectedPath) || files[0];
  const lineCount = activeFile ? activeFile.content.split('\n').length : 0;

  const copyFile = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-neutral-900 pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Android Project Source
          </h1>
          <p className="mt-1 text-sm text-neutral-400">
            com.jarvis.assistant · {files.length} modular files · Pure Kotlin + Jetpack Compose, under 300 lines per file.
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadZip}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2 text-xs font-medium bg-white text-black rounded-md hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Download ZIP
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-6 items-start">
        {/* Sidebar File Tree */}
        <aside className="bg-[#070707] border border-neutral-900 rounded-lg overflow-hidden">
          <div className="p-3 border-b border-neutral-900">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter files…"
                className="w-full bg-black text-white placeholder-neutral-500 text-xs pl-8 pr-3 py-2 rounded-md border border-neutral-800 focus:outline-none focus:border-neutral-500"
              />
            </div>
          </div>

          <div className="max-h-[580px] overflow-y-auto py-2">
            {groups.length === 0 && (
              <p className="px-4 py-6 text-xs text-neutral-500">No files match "{query}".</p>
            )}
            {groups.map(({ group, items }) => (
              <div key={group} className="mb-3 last:mb-0">
                <div className="px-4 py-1.5 text-[11px] font-medium text-neutral-500">
                  {group}
                </div>
                {items.map((file) => {
                  const fileName = file.path.split('/').pop() || file.path;
                  const isActive = activeFile?.path === file.path;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => onSelectPath(file.path)}
                      className={`w-full flex items-center gap-2 px-4 py-2 text-left text-xs transition-colors ${
                        isActive
                          ? 'bg-neutral-900 text-white font-medium'
                          : 'text-neutral-400 hover:bg-neutral-950 hover:text-neutral-200'
                      }`}
                    >
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-70" />
                      <span className="truncate font-mono">{fileName}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </aside>

        {/* Source Code Viewer */}
        {activeFile && (
          <div className="bg-[#070707] border border-neutral-900 rounded-lg overflow-hidden min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 border-b border-neutral-900">
              <div className="min-w-0">
                <div className="text-xs font-mono text-white truncate">{activeFile.path}</div>
                <div className="text-xs text-neutral-400 mt-0.5 flex flex-wrap items-center gap-2">
                  <span>{activeFile.description}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{lineCount} lines</span>
                </div>
              </div>
              <button
                type="button"
                onClick={copyFile}
                className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1.5 text-xs font-medium text-neutral-300 border border-neutral-800 rounded-md hover:border-neutral-600 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy file'}
              </button>
            </div>

            <div className="overflow-auto max-h-[600px] bg-black">
              <table className="w-full text-xs font-mono border-collapse">
                <tbody>
                  {activeFile.content.split('\n').map((line, index) => (
                    <tr key={index} className="hover:bg-neutral-950">
                      <td className="select-none text-right pr-4 pl-4 py-0.5 text-neutral-600 tabular-nums align-top w-12">
                        {index + 1}
                      </td>
                      <td className="pr-4 py-0.5 text-neutral-200 whitespace-pre">
                        {line || ' '}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
