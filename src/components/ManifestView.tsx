import React from 'react';
import {
  ANDROID_COMPONENTS,
  ANDROID_PERMISSIONS,
  ANDROID_QUERIES,
  GRADLE_DEPENDENCIES,
  WAKE_PHRASES,
} from '../data/androidProject';

interface ManifestViewProps {
  grantedPermissions: Record<string, boolean>;
  onTogglePermission: (name: string) => void;
}

export const ManifestView: React.FC<ManifestViewProps> = ({
  grantedPermissions,
  onTogglePermission,
}) => {
  return (
    <div className="mx-auto max-w-6xl px-6 py-10 space-y-12">
      <div className="border-b border-neutral-900 pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Manifest & Build Specification
        </h1>
        <p className="mt-1 text-sm text-neutral-400">
          Verified against the Jarvis Android specification. Zero Firebase, no login, no QUERY_ALL_PACKAGES.
        </p>
      </div>

      {/* Core Identity */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 border-b border-neutral-900 pb-10">
        <div>
          <div className="text-xs text-neutral-500">App Name</div>
          <div className="mt-1 text-base font-medium text-white">Jarvis</div>
        </div>
        <div>
          <div className="text-xs text-neutral-500">Package ID</div>
          <div className="mt-1 text-base font-mono text-white">com.jarvis.assistant</div>
        </div>
        <div>
          <div className="text-xs text-neutral-500">Default Voice</div>
          <div className="mt-1 text-base font-medium text-white">Kore</div>
        </div>
        <div>
          <div className="text-xs text-neutral-500">Wake Phrases</div>
          <div className="mt-1 text-sm font-mono text-white">{WAKE_PHRASES.join(', ')}</div>
        </div>
      </section>

      {/* Permissions */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-white">Declared Permissions</h2>
          <p className="text-xs text-neutral-400 mt-1">
            Toggle runtime permissions to test how the live Assistant view responds when a permission is denied.
          </p>
        </div>
        <div className="border border-neutral-900 rounded-lg overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0A0A] text-neutral-400 border-b border-neutral-900">
              <tr>
                <th className="px-4 py-3 font-medium">Permission</th>
                <th className="px-4 py-3 font-medium">Purpose</th>
                <th className="px-4 py-3 font-medium text-right">Type / Simulation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-900">
              {ANDROID_PERMISSIONS.map((perm) => {
                const granted = grantedPermissions[perm.name] ?? true;
                return (
                  <tr key={perm.name} className="hover:bg-[#080808]">
                    <td className="px-4 py-3 font-mono text-white">{perm.name}</td>
                    <td className="px-4 py-3 text-neutral-400">{perm.purpose}</td>
                    <td className="px-4 py-3 text-right">
                      {perm.runtime ? (
                        <button
                          type="button"
                          onClick={() => onTogglePermission(perm.name)}
                          className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                            granted
                              ? 'bg-white text-black border-white'
                              : 'bg-black text-neutral-400 border-neutral-800 hover:text-white'
                          }`}
                        >
                          {granted ? 'Runtime · Granted' : 'Runtime · Denied'}
                        </button>
                      ) : (
                        <span className="text-neutral-500">Install-time</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Queries & Components */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-white">Scoped &lt;queries&gt; Intents</h2>
          <div className="border border-neutral-900 rounded-lg divide-y divide-neutral-900">
            {ANDROID_QUERIES.map((q) => (
              <div key={q.intent} className="px-4 py-3.5">
                <div className="font-mono text-xs text-white">{q.intent}</div>
                <div className="text-xs text-neutral-400 mt-1">{q.scope}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-base font-semibold text-white">Manifest Components</h2>
          <div className="border border-neutral-900 rounded-lg divide-y divide-neutral-900">
            {ANDROID_COMPONENTS.map((comp) => (
              <div key={comp.name} className="px-4 py-3.5 flex items-start justify-between gap-4">
                <div>
                  <div className="font-mono text-xs text-white">{comp.name}</div>
                  <div className="text-xs text-neutral-400 mt-1">{comp.type}</div>
                </div>
                <span className="text-xs text-neutral-500 font-mono shrink-0">
                  exported={comp.exported}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Gradle Stack */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-white">Pinned Gradle Stack</h2>
        <div className="border border-neutral-900 rounded-lg overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0A0A] text-neutral-400 border-b border-neutral-900">
              <tr>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Coordinate</th>
                <th className="px-4 py-3 font-medium text-right">Version</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-900">
              {GRADLE_DEPENDENCIES.map((dep) => (
                <tr key={dep.artifact} className="hover:bg-[#080808]">
                  <td className="px-4 py-2.5 text-neutral-400">{dep.group}</td>
                  <td className="px-4 py-2.5 font-mono text-white">{dep.artifact}</td>
                  <td className="px-4 py-2.5 font-mono text-neutral-300 text-right tabular-nums">
                    {dep.version}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
