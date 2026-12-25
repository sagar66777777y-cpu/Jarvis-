import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  FolderPlus,
  HardDrive,
  LogOut,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  createDriveFolder,
  deleteDriveFile,
  downloadDriveFile,
  DriveFile,
  DriveUnauthorizedError,
  formatDriveDate,
  formatDriveFileSize,
  friendlyMimeLabel,
  listDriveFiles,
  renameDriveFile,
  uploadBlobToDrive,
} from '../lib/driveApi';
import { GoogleSignInButton } from './GoogleSignInButton';

interface DriveViewProps {
  user: User | null;
  accessToken: string | null;
  isCheckingAuth: boolean;
  needsAuth: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onTokenExpired: () => void;
  buildProjectZipBlob: () => Promise<Blob>;
}

type FileFilter = 'all' | 'folders' | 'archives' | 'code';

type ConfirmAction =
  | { kind: 'delete'; file: DriveFile }
  | { kind: 'rename'; file: DriveFile; nextName: string }
  | { kind: 'save-zip'; fileName: string }
  | { kind: 'create-folder'; folderName: string };

export const DriveView: React.FC<DriveViewProps> = ({
  user,
  accessToken,
  isCheckingAuth,
  needsAuth,
  isSigningIn,
  authNotice,
  onSignIn,
  onSignOut,
  onTokenExpired,
  buildProjectZipBlob,
}) => {
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FileFilter>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadFiles = useCallback(
    async (query = '') => {
      if (!accessToken) return;
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const result = await listDriveFiles(accessToken, query);
        setFiles(result);
      } catch (err: unknown) {
        if (err instanceof DriveUnauthorizedError) {
          onTokenExpired();
          setErrorMsg(err.message);
        } else {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load Google Drive files.');
        }
      } finally {
        setIsLoading(false);
      }
    },
    [accessToken, onTokenExpired],
  );

  useEffect(() => {
    if (accessToken && !needsAuth) {
      loadFiles('');
    }
  }, [accessToken, needsAuth, loadFiles]);

  const filteredFiles = useMemo(() => {
    return files.filter((file) => {
      if (filter === 'folders') return file.mimeType === 'application/vnd.google-apps.folder';
      if (filter === 'archives') {
        return file.mimeType.includes('zip') || file.name.toLowerCase().endsWith('.zip');
      }
      if (filter === 'code') {
        return (
          file.mimeType.startsWith('text/') ||
          file.mimeType.includes('xml') ||
          file.mimeType.includes('json') ||
          file.mimeType === 'application/vnd.google-apps.document' ||
          /\.(kt|kts|xml|json|md|txt)$/i.test(file.name)
        );
      }
      return true;
    });
  }, [files, filter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadFiles(searchQuery);
  };

  const handleDownload = async (file: DriveFile) => {
    if (!accessToken) return;
    setErrorMsg(null);
    try {
      const blob = await downloadDriveFile(accessToken, file);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.mimeType.startsWith('application/vnd.google-apps.')
        ? `${file.name}.txt`
        : file.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err: unknown) {
      if (err instanceof DriveUnauthorizedError) {
        onTokenExpired();
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to download file.');
    }
  };

  const handleUploadSelectedFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (!selected || !accessToken) return;

    setIsMutating(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const uploaded = await uploadBlobToDrive(
        accessToken,
        selected.name,
        selected,
        selected.type || 'application/octet-stream',
      );
      setStatusMsg(`Uploaded "${uploaded.name}" to Google Drive.`);
      await loadFiles(searchQuery);
    } catch (err: unknown) {
      if (err instanceof DriveUnauthorizedError) {
        onTokenExpired();
      }
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setIsMutating(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction || !accessToken) return;
    setIsMutating(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      if (confirmAction.kind === 'delete') {
        await deleteDriveFile(accessToken, confirmAction.file.id);
        setStatusMsg(`Deleted "${confirmAction.file.name}" from Google Drive.`);
      } else if (confirmAction.kind === 'rename') {
        const trimmed = confirmAction.nextName.trim();
        if (!trimmed) {
          setErrorMsg('Please enter a non-empty file name.');
          return;
        }
        await renameDriveFile(accessToken, confirmAction.file.id, trimmed);
        setStatusMsg(`Renamed "${confirmAction.file.name}" to "${trimmed}".`);
      } else if (confirmAction.kind === 'save-zip') {
        const blob = await buildProjectZipBlob();
        const fileName = confirmAction.fileName.trim() || 'jarvis-android-project.zip';
        await uploadBlobToDrive(accessToken, fileName, blob, 'application/zip');
        setStatusMsg(`Saved "${fileName}" to Google Drive.`);
      } else if (confirmAction.kind === 'create-folder') {
        const folderName = confirmAction.folderName.trim();
        if (!folderName) {
          setErrorMsg('Please enter a folder name.');
          return;
        }
        await createDriveFolder(accessToken, folderName);
        setStatusMsg(`Created folder "${folderName}" in Google Drive.`);
      }

      setConfirmAction(null);
      await loadFiles(searchQuery);
    } catch (err: unknown) {
      if (err instanceof DriveUnauthorizedError) {
        setConfirmAction(null);
        onTokenExpired();
      }
      setErrorMsg(err instanceof Error ? err.message : 'Google Drive action failed.');
    } finally {
      setIsMutating(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-20 flex flex-col items-center justify-center gap-3">
        <div className="w-6 h-6 rounded-full border-2 border-neutral-800 border-t-white animate-spin" />
        <p className="text-sm text-neutral-400">Checking Google Drive connection…</p>
      </div>
    );
  }

  if (needsAuth || !accessToken) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <div className="bg-[#070707] border border-neutral-900 rounded-lg p-10 text-center space-y-6">
          <div className="w-12 h-12 mx-auto rounded-lg bg-black border border-neutral-800 flex items-center justify-center">
            <HardDrive className="w-5 h-5 text-white" />
          </div>
          <div className="space-y-2 max-w-lg mx-auto">
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Connect Google Drive
            </h1>
            <p className="text-sm text-neutral-400 leading-relaxed">
              Sign in with Google to browse your Drive files, upload local files, organize folders, and save your customized <span className="font-mono text-neutral-200">jarvis-android-project.zip</span> directly to Google Drive.
            </p>
          </div>

          <div className="flex justify-center pt-1">
            <GoogleSignInButton onClick={onSignIn} disabled={isSigningIn} />
          </div>

          {authNotice && (
            <p className="text-xs text-neutral-200 bg-neutral-900 border border-neutral-700 rounded-md px-4 py-2.5 inline-block">
              {authNotice}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-neutral-900 pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Google Drive
          </h1>
          <p className="mt-1 text-sm text-neutral-400 flex flex-wrap items-center gap-2">
            <span>{user?.displayName || user?.email || 'Connected account'}</span>
            {user?.email && user?.displayName && (
              <>
                <span aria-hidden="true">·</span>
                <span>{user.email}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isMutating}
            onClick={() =>
              setConfirmAction({
                kind: 'save-zip',
                fileName: 'jarvis-android-project.zip',
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white text-black rounded-md hover:bg-neutral-200 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            Save Project ZIP
          </button>

          <button
            type="button"
            disabled={isMutating}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-neutral-200 border border-neutral-800 rounded-md hover:border-neutral-600 hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload file
          </button>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={handleUploadSelectedFile}
          />

          <button
            type="button"
            disabled={isMutating}
            onClick={() =>
              setConfirmAction({
                kind: 'create-folder',
                folderName: 'Jarvis Builds',
              })
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-neutral-200 border border-neutral-800 rounded-md hover:border-neutral-600 hover:text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            New folder
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-neutral-400 border border-neutral-900 rounded-md hover:border-neutral-700 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {/* Notices */}
      {statusMsg && (
        <div className="flex items-center justify-between gap-4 text-xs text-neutral-100 bg-[#0D0D0D] border border-neutral-700 rounded-md px-4 py-2.5">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            aria-label="Dismiss message"
            className="text-neutral-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-100 bg-neutral-900 border border-neutral-700 rounded-md px-4 py-2.5">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => loadFiles(searchQuery)}
            className="text-white underline underline-offset-4 hover:text-neutral-300"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full sm:max-w-md">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Drive files…"
              className="w-full bg-[#080808] text-white placeholder-neutral-500 text-xs pl-9 pr-3 py-2.5 rounded-md border border-neutral-800 focus:outline-none focus:border-neutral-500"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="px-3.5 py-2.5 text-xs font-medium text-neutral-200 border border-neutral-800 rounded-md hover:border-neutral-600 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Search
          </button>
          <button
            type="button"
            disabled={isLoading}
            aria-label="Refresh Drive files"
            onClick={() => loadFiles(searchQuery)}
            className="p-2.5 text-neutral-400 border border-neutral-800 rounded-md hover:border-neutral-600 hover:text-white transition-colors shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </form>

        <div className="flex items-center gap-1 p-1 bg-[#080808] border border-neutral-900 rounded-lg self-start sm:self-auto">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'folders', label: 'Folders' },
              { id: 'archives', label: 'Archives' },
              { id: 'code', label: 'Code / Docs' },
            ] as { id: FileFilter; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === item.id ? 'bg-white text-black' : 'text-neutral-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Files Table */}
      <div className="border border-neutral-900 rounded-lg overflow-hidden bg-[#050505]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#0A0A0A] text-neutral-400 border-b border-neutral-900">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium hidden sm:table-cell">Type</th>
              <th className="px-4 py-3 font-medium hidden md:table-cell">Modified</th>
              <th className="px-4 py-3 font-medium text-right hidden sm:table-cell">Size</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-900">
            {isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="h-11">
                  <td className="px-4 py-3">
                    <div className="h-3 w-48 bg-neutral-900 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell">
                    <div className="h-3 w-16 bg-neutral-900 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell">
                    <div className="h-3 w-24 bg-neutral-900 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell">
                    <div className="h-3 w-14 bg-neutral-900 rounded ml-auto animate-pulse" />
                  </td>
                  <td className="px-4 py-3">
                    <div className="h-3 w-20 bg-neutral-900 rounded ml-auto animate-pulse" />
                  </td>
                </tr>
              ))}

            {!isLoading && filteredFiles.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-14 text-center">
                  <p className="text-sm text-neutral-300">No files found in Google Drive.</p>
                  <p className="mt-1 text-xs text-neutral-500">
                    Try clearing your search or save your Jarvis Android project ZIP to get started.
                  </p>
                </td>
              </tr>
            )}

            {!isLoading &&
              filteredFiles.map((file) => {
                const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
                return (
                  <tr key={file.id} className="hover:bg-[#0A0A0A] transition-colors">
                    <td className="px-4 py-3 font-medium text-white max-w-[280px] truncate">
                      {file.name}
                    </td>
                    <td className="px-4 py-3 text-neutral-400 hidden sm:table-cell">
                      {friendlyMimeLabel(file.mimeType)}
                    </td>
                    <td className="px-4 py-3 text-neutral-400 tabular-nums hidden md:table-cell">
                      {formatDriveDate(file.modifiedTime)}
                    </td>
                    <td className="px-4 py-3 text-neutral-400 font-mono tabular-nums text-right hidden sm:table-cell">
                      {isFolder ? '—' : formatDriveFileSize(file.size)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open ${file.name} in Google Drive`}
                            className="p-1.5 text-neutral-400 hover:text-white transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {!isFolder && (
                          <button
                            type="button"
                            onClick={() => handleDownload(file)}
                            aria-label={`Download ${file.name}`}
                            className="p-1.5 text-neutral-400 hover:text-white transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              kind: 'rename',
                              file,
                              nextName: file.name,
                            })
                          }
                          aria-label={`Rename ${file.name}`}
                          className="p-1.5 text-neutral-400 hover:text-white transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ kind: 'delete', file })}
                          aria-label={`Delete ${file.name}`}
                          className="p-1.5 text-neutral-400 hover:text-white transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {/* Explicit Confirmation Modal for Drive Mutations */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-[#0A0A0A] border border-neutral-800 rounded-lg p-6 space-y-5">
            {confirmAction.kind === 'delete' && (
              <>
                <div className="space-y-2">
                  <h2 className="text-base font-semibold text-white">Delete file from Google Drive?</h2>
                  <p className="text-sm text-neutral-400 leading-relaxed">
                    This will permanently delete <span className="text-white font-medium">{confirmAction.file.name}</span> from your Google Drive. This action cannot be undone.
                  </p>
                </div>
              </>
            )}

            {confirmAction.kind === 'rename' && (
              <div className="space-y-3">
                <h2 className="text-base font-semibold text-white">Rename Drive file?</h2>
                <p className="text-xs text-neutral-400">
                  Update the name of <span className="text-neutral-200">{confirmAction.file.name}</span> in Google Drive.
                </p>
                <input
                  type="text"
                  value={confirmAction.nextName}
                  onChange={(e) =>
                    setConfirmAction({ ...confirmAction, nextName: e.target.value })
                  }
                  className="w-full bg-black text-white text-sm px-3 py-2 rounded-md border border-neutral-700 focus:outline-none focus:border-white"
                />
              </div>
            )}

            {confirmAction.kind === 'save-zip' && (
              <div className="space-y-3">
                <h2 className="text-base font-semibold text-white">Save Android project to Drive?</h2>
                <p className="text-xs text-neutral-400">
                  Creates a new archive containing all Jarvis Kotlin, Gradle, and adaptive icon files inside your Google Drive.
                </p>
                <input
                  type="text"
                  value={confirmAction.fileName}
                  onChange={(e) =>
                    setConfirmAction({ ...confirmAction, fileName: e.target.value })
                  }
                  className="w-full bg-black text-white font-mono text-sm px-3 py-2 rounded-md border border-neutral-700 focus:outline-none focus:border-white"
                />
              </div>
            )}

            {confirmAction.kind === 'create-folder' && (
              <div className="space-y-3">
                <h2 className="text-base font-semibold text-white">Create Google Drive folder?</h2>
                <p className="text-xs text-neutral-400">
                  Adds a new folder in the root of your Google Drive.
                </p>
                <input
                  type="text"
                  value={confirmAction.folderName}
                  onChange={(e) =>
                    setConfirmAction({ ...confirmAction, folderName: e.target.value })
                  }
                  className="w-full bg-black text-white text-sm px-3 py-2 rounded-md border border-neutral-700 focus:outline-none focus:border-white"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isMutating}
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 text-xs font-medium text-neutral-300 border border-neutral-800 rounded-md hover:border-neutral-600 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={executeConfirmedAction}
                className="px-4 py-2 text-xs font-medium bg-white text-black rounded-md hover:bg-neutral-200 disabled:opacity-50 transition-colors"
              >
                {isMutating
                  ? 'Working…'
                  : confirmAction.kind === 'delete'
                    ? 'Delete'
                    : confirmAction.kind === 'rename'
                      ? 'Confirm Rename'
                      : confirmAction.kind === 'save-zip'
                        ? 'Save to Drive'
                        : 'Create Folder'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
