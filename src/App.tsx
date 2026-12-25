import { useCallback, useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import type { User } from 'firebase/auth';
import { AssistantView } from './components/AssistantView';
import { IconStudioView } from './components/IconStudioView';
import { ProjectExplorerView } from './components/ProjectExplorerView';
import { ManifestView } from './components/ManifestView';
import { DriveView } from './components/DriveView';
import { AdaptiveIconOptions, DEFAULT_ICON_OPTIONS } from './lib/orbMath';
import { ANDROID_PERMISSIONS, buildAndroidProjectFiles } from './data/androidProject';
import { clearCachedToken, googleSignIn, initAuth, logoutGoogle } from './lib/googleAuth';

type ActiveTab = 'assistant' | 'icon' | 'project' | 'manifest' | 'drive';

const ORB_FILE_PATH = 'app/src/main/java/com/jarvis/assistant/ui/orb/FibonacciOrb.kt';
const STORAGE_ICON_KEY = 'jarvis_icon_options_v1';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('assistant');
  const [selectedFilePath, setSelectedFilePath] = useState<string>(ORB_FILE_PATH);
  const [downloading, setDownloading] = useState(false);

  // Firebase Auth & in-memory Google Drive access token
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, []);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logoutGoogle();
    setUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
  };

  const handleTokenExpired = useCallback(() => {
    clearCachedToken();
    setAccessToken(null);
    setNeedsAuth(true);
    setAuthNotice('Your Google Drive session expired. Please sign in again.');
  }, []);

  const [iconOptions, setIconOptions] = useState<AdaptiveIconOptions>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ICON_KEY);
      if (saved) {
        return { ...DEFAULT_ICON_OPTIONS, ...JSON.parse(saved) };
      }
    } catch {
      // Ignore storage read failures
    }
    return DEFAULT_ICON_OPTIONS;
  });

  const [grantedPermissions, setGrantedPermissions] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const p of ANDROID_PERMISSIONS) {
      initial[p.name] = true;
    }
    return initial;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ICON_KEY, JSON.stringify(iconOptions));
    } catch {
      // Ignore storage write failures
    }
  }, [iconOptions]);

  const projectFiles = useMemo(() => buildAndroidProjectFiles(iconOptions), [iconOptions]);

  const buildProjectZipBlob = useCallback(async (): Promise<Blob> => {
    const zip = new JSZip();
    for (const file of projectFiles) {
      zip.file(file.path, file.content);
    }
    return zip.generateAsync({ type: 'blob' });
  }, [projectFiles]);

  const handleOpenOrbCode = () => {
    setSelectedFilePath(ORB_FILE_PATH);
    setActiveTab('project');
  };

  const handleTogglePermission = (name: string) => {
    setGrantedPermissions((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const handleDownloadZip = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const blob = await buildProjectZipBlob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'jarvis-android-project.zip';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setDownloading(false);
    }
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'assistant', label: 'Assistant' },
    { id: 'icon', label: 'Icon' },
    { id: 'project', label: 'Project' },
    { id: 'manifest', label: 'Manifest' },
    { id: 'drive', label: 'Drive' },
  ];

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <header className="sticky top-0 z-30 bg-black/95 backdrop-blur-sm border-b border-neutral-900">
        <div className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('assistant')}
            className="text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Jarvis
          </button>

          <nav className="flex items-center gap-6 overflow-x-auto">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 text-sm transition-colors whitespace-nowrap shrink-0 border-b ${
                    isActive
                      ? 'text-white font-medium border-white'
                      : 'text-neutral-400 border-transparent hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={downloading}
            className="px-4 py-2 text-xs font-medium bg-white text-black rounded-md hover:bg-neutral-200 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {downloading ? 'Preparing…' : 'Download ZIP'}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {activeTab === 'assistant' && (
          <AssistantView
            onOpenOrbCode={handleOpenOrbCode}
            grantedPermissions={grantedPermissions}
          />
        )}
        {activeTab === 'icon' && (
          <IconStudioView
            iconOptions={iconOptions}
            onChangeOptions={setIconOptions}
          />
        )}
        {activeTab === 'project' && (
          <ProjectExplorerView
            files={projectFiles}
            selectedPath={selectedFilePath}
            onSelectPath={setSelectedFilePath}
            onDownloadZip={handleDownloadZip}
          />
        )}
        {activeTab === 'manifest' && (
          <ManifestView
            grantedPermissions={grantedPermissions}
            onTogglePermission={handleTogglePermission}
          />
        )}
        {activeTab === 'drive' && (
          <DriveView
            user={user}
            accessToken={accessToken}
            isCheckingAuth={isCheckingAuth}
            needsAuth={needsAuth}
            isSigningIn={isSigningIn}
            authNotice={authNotice}
            onSignIn={handleGoogleSignIn}
            onSignOut={handleGoogleSignOut}
            onTokenExpired={handleTokenExpired}
            buildProjectZipBlob={buildProjectZipBlob}
          />
        )}
      </main>
    </div>
  );
}
