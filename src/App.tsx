import { useState, useEffect, useRef } from 'react';
import { 
  Lock, RefreshCw, Layers, LayoutDashboard, FolderSync, 
  Cloud, Terminal, Settings, LogOut, Check, ArrowRight, AppWindow, ShieldAlert
} from 'lucide-react';
import LockScreen from './components/LockScreen';
import DashboardView from './components/DashboardView';
import FoldersView from './components/FoldersView';
import ProvidersView from './components/ProvidersView';
import LogsView from './components/LogsView';
import SettingsView from './components/SettingsView';
import ConflictsView from './components/ConflictsView';
import { SyncFolder, CloudProvider, SyncLog, QueueItem, AppPreferences, SyncStats, SyncConflict } from './types';

type ActiveTab = 'dashboard' | 'folders' | 'providers' | 'logs' | 'settings' | 'conflicts';

export default function App() {
  const [unlocked, setUnlocked] = useState<boolean | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const lastActivityRef = useRef<number>(Date.now());
  
  // App states sourced from the Express API Server
  const [folders, setFolders] = useState<SyncFolder[]>([]);
  const [providers, setProviders] = useState<CloudProvider[]>([]);
  const [logs, setLogs] = useState<SyncLog[]>([]);
  const [preferences, setPreferences] = useState<AppPreferences | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [syncStats, setSyncStats] = useState<SyncStats>({
    totalFiles: 0,
    syncedFiles: 0,
    failedFiles: 0,
    totalSize: 0,
    transferSpeed: 0,
    syncProgress: 0,
    engineState: 'idle'
  });

  // Polling intervals
  useEffect(() => {
    checkRegistration();
  }, []);

  useEffect(() => {
    if (unlocked === true) {
      // First load
      fetchAppData();
      // Setup dynamic system updates poller (runs every 1.5s)
      const interval = setInterval(() => {
        fetchQueueAndLogs();
      }, 1500);

      return () => clearInterval(interval);
    }
  }, [unlocked]);

  // Inactivity monitoring for lock screen
  useEffect(() => {
    if (unlocked !== true || !preferences?.autoLockDelay || preferences.autoLockDelay <= 0) {
      return;
    }

    lastActivityRef.current = Date.now();

    const handleUserActivity = () => {
      lastActivityRef.current = Date.now();
    };

    // User interaction events
    const events = ['mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll', 'click'];
    events.forEach(event => {
      window.addEventListener(event, handleUserActivity);
    });

    // Check inactivity every 1 second
    const interval = setInterval(() => {
      const elapsedSeconds = (Date.now() - lastActivityRef.current) / 1000;
      if (elapsedSeconds >= (preferences.autoLockDelay || 0)) {
        // Trigger lock
        handleLockSession();
      }
    }, 1000);

    return () => {
      events.forEach(event => {
        window.removeEventListener(event, handleUserActivity);
      });
      clearInterval(interval);
    };
  }, [unlocked, preferences?.autoLockDelay]);

  const checkRegistration = async () => {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      setUnlocked(data.unlocked);
    } catch (err) {
      setUnlocked(false);
    }
  };

  const fetchAppData = async () => {
    try {
      const [foldersRes, providersRes, settingsRes, queueRes, logsRes, conflictsRes] = await Promise.all([
        fetch('/api/folders'),
        fetch('/api/providers'),
        fetch('/api/settings'),
        fetch('/api/queue'),
        fetch('/api/logs'),
        fetch('/api/conflicts')
      ]);

      setFolders(await foldersRes.json());
      setProviders(await providersRes.json());
      setPreferences(await settingsRes.json());
      setConflicts(await conflictsRes.json());
      
      const queueData = await queueRes.json();
      setQueue(queueData.queue);
      setSyncStats(queueData.stats);

      setLogs(await logsRes.json());
    } catch (err) {
      console.error("Failed fetching app configurations:", err);
    }
  };

  // Light-weight polling routine for queue speeds and logs list
  const fetchQueueAndLogs = async () => {
    try {
      const [queueRes, logsRes, foldersRes, conflictsRes] = await Promise.all([
        fetch('/api/queue'),
        fetch('/api/logs'),
        fetch('/api/folders'),
        fetch('/api/conflicts')
      ]);
      
      const queueData = await queueRes.json();
      setQueue(queueData.queue);
      setSyncStats(queueData.stats);
      setLogs(await logsRes.json());
      setFolders(await foldersRes.json());
      setConflicts(await conflictsRes.json());
    } catch (err) {
      console.warn("Daemon polling failed.");
    }
  };

  const fetchConflicts = async () => {
    try {
      const res = await fetch('/api/conflicts');
      if (res.ok) {
        setConflicts(await res.json());
      }
    } catch (err) {
      console.warn("Could not query conflict rows.");
    }
  };

  const handleResolveConflict = async (id: string, choice: 'local' | 'remote') => {
    try {
      const res = await fetch(`/api/conflicts/${id}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choice })
      });
      if (res.ok) {
        const data = await res.json();
        setConflicts(data.conflicts);
        fetchQueueAndLogs();
      }
    } catch (err) {
      console.error("Conflict resolution failed call:", err);
    }
  };

  // Lock Client Session
  const handleLockSession = async () => {
    try {
      const res = await fetch('/api/auth/lock', { method: 'POST' });
      if (res.ok) {
        setUnlocked(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Toggle Synchronization Engine (Pause / Resume)
  const handleTogglePause = async () => {
    if (!unlocked) return;
    try {
      const isCurrentlyPaused = syncStats?.engineState === 'paused';
      const endpoint = isCurrentlyPaused ? '/api/sync/resume' : '/api/sync/pause';
      
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (res.ok) {
        const data = await res.json();
        if (data.stats) {
          setSyncStats(data.stats);
        }
        fetchQueueAndLogs();
      }
    } catch (err) {
      console.error("Failed to toggle synchronization engine state:", err);
    }
  };

  const handleAddFolder = async (folderDetails: any) => {
    const res = await fetch('/api/folders/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(folderDetails)
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed registers");
    }
    setFolders(await res.json());
    fetchAppData();
  };

  const handleDeleteFolder = async (id: string) => {
    const res = await fetch(`/api/folders/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setFolders(await res.json());
      fetchAppData();
    }
  };

  const handleToggleFolder = async (id: string) => {
    const res = await fetch(`/api/folders/${id}/toggle`, { method: 'POST' });
    if (res.ok) {
      setFolders(await res.json());
      fetchAppData();
    }
  };

  const handleUpdateFolderSchedule = async (id: string, cronSchedule: string) => {
    try {
      const res = await fetch(`/api/folders/${id}/schedule`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cronSchedule })
      });
      if (res.ok) {
        const data = await res.json();
        setFolders(data.folders);
        fetchQueueAndLogs();
      }
    } catch (err) {
      console.error("Failed to update directory cron schedule:", err);
    }
  };

  const handleConnectProvider = async (providerId: string, details: any) => {
    const res = await fetch('/api/providers/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ providerId, ...details })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Credential error");
    }
    setProviders(await res.json());
    fetchAppData();
  };

  const handleDisconnectProvider = async (providerId: string) => {
    const res = await fetch('/api/providers/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ providerId })
    });
    if (res.ok) {
      setProviders(await res.json());
      fetchAppData();
    }
  };

  const handleUpdatePreferences = async (updatedPrefs: AppPreferences) => {
    const res = await fetch('/api/settings/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedPrefs)
    });
    if (res.ok) {
      setPreferences(await res.json());
      fetchAppData();
    }
  };

  const handleClearLogs = async () => {
    const res = await fetch('/api/logs/clear', { method: 'POST' });
    if (res.ok) {
      setLogs(await res.json());
    }
  };

  const triggerGlobalSync = async () => {
    const res = await fetch('/api/sync/trigger', { method: 'POST' });
    if (res.ok) {
      fetchAppData();
    }
  };

  const handleUnlockSuccess = () => {
    setUnlocked(true);
  };

  if (unlocked === null) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 font-sans">
        <div className="text-xs font-mono text-slate-400 animate-pulse">Establishing Desktop Client Port Linkage...</div>
      </div>
    );
  }

  // Session guard
  if (!unlocked) {
    return <LockScreen onUnlockSuccess={handleUnlockSuccess} />;
  }

  return (
    <div className="h-screen w-screen bg-[#030304] flex items-center justify-center font-sans overflow-hidden p-0 md:p-4 text-slate-200">
      
      {/* Simulation Window frame mock */}
      <div className="h-full w-full max-w-7xl md:h-[95vh] bg-[#0A0A0C]/90 backdrop-blur-md rounded-none md:rounded-2xl border border-white/10 shadow-2xl flex flex-col md:flex-row overflow-hidden relative">
        
        {/* Atmosphere Background */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
          <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/10 rounded-full blur-[120px]"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-600/5 rounded-full blur-[100px]"></div>
        </div>

        {/* Visual Sidebar */}
        <div className="w-full md:w-64 bg-[#09090B] text-slate-300 shrink-0 border-b md:border-b-0 md:border-r border-white/5 flex flex-col justify-between z-10">
          
          <div>
            {/* macOS Window Titlebar controls dots */}
            <div className="p-4 flex items-center justify-between border-b border-white/5 relative">
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500/80 border border-red-500/20"></span>
                <span className="h-2.5 w-2.5 rounded-full bg-yellow-500/80 border border-yellow-500/20"></span>
                <span className="h-2.5 w-2.5 rounded-full bg-green-500/80 border border-green-500/20"></span>
              </div>
              
              <span className="text-[10px] uppercase font-mono tracking-widest text-slate-500 font-bold">gosync-client</span>
            </div>

            {/* Sidebar App Header */}
            <div className="p-5 flex items-center gap-3 border-b border-white/5">
              <div className="h-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-indigo-500/30">
                <FolderSync className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-bold tracking-tight text-white uppercase">GoSync</h1>
                <p className="text-[10px] text-slate-400 mt-0.5 truncate">Active daemon monitoring</p>
              </div>
            </div>

            {/* Navigation options list */}
            <nav className="p-3 space-y-1">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`w-full flex items-center justify-between px-3 h-10 rounded-lg text-xs font-semibold cursor-pointer transition-all border ${
                  activeTab === 'dashboard' 
                    ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.1)]' 
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <LayoutDashboard className="h-4 w-4 shrink-0" />
                  <span>Interactive Cockpit</span>
                </div>
                {queue.length > 0 && (
                  <span className="h-2 w-2 rounded-full bg-indigo-400 animate-ping"></span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('folders')}
                className={`w-full flex items-center justify-between px-3 h-10 rounded-lg text-xs font-semibold cursor-pointer transition-all border ${
                  activeTab === 'folders' 
                    ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.1)]' 
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FolderSync className="h-4 w-4 shrink-0" />
                  <span>Folder Mappings</span>
                </div>
                {folders.filter(f => f.enabled).length > 0 && (
                  <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 bg-white/5 border border-white/10 text-slate-300 rounded-md">
                    {folders.filter(f => f.enabled).length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('providers')}
                className={`w-full flex items-center justify-between px-3 h-10 rounded-lg text-xs font-semibold cursor-pointer transition-all border ${
                  activeTab === 'providers' 
                    ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.1)]' 
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Cloud className="h-4 w-4 shrink-0" />
                  <span>Cloud Accounts</span>
                </div>
                {providers.filter(p => p.connected).length > 0 && (
                  <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 bg-indigo-500/20 border border-indigo-500/30 text-indigo-400 rounded-md uppercase">
                    {providers.filter(p => p.connected).length} OK
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('logs')}
                className={`w-full flex items-center justify-between px-3 h-10 rounded-lg text-xs font-semibold cursor-pointer transition-all border ${
                  activeTab === 'logs' 
                    ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.1)]' 
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Terminal className="h-4 w-4 shrink-0" />
                  <span>Execution Logs</span>
                </div>
              </button>

              <button
                onClick={() => setActiveTab('conflicts')}
                className={`w-full flex items-center justify-between px-3 h-10 rounded-lg text-xs font-semibold cursor-pointer transition-all border ${
                  activeTab === 'conflicts' 
                    ? 'bg-amber-500/10 text-amber-500 border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.15)]' 
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="h-4 w-4 shrink-0 px-0" />
                  <span>Checksum Conflicts</span>
                </div>
                {conflicts.filter(c => c.status === 'pending').length > 0 && (
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 bg-amber-500/20 border border-amber-500/30 text-amber-400 rounded-md animate-pulse shrink-0">
                    {conflicts.filter(c => c.status === 'pending').length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('settings')}
                className={`w-full flex items-center justify-between px-3 h-10 rounded-lg text-xs font-semibold cursor-pointer transition-all border ${
                  activeTab === 'settings' 
                    ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.1)]' 
                    : 'border-transparent text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Settings className="h-4 w-4 shrink-0" />
                  <span>App settings</span>
                </div>
              </button>
            </nav>
          </div>

          {/* System Architect Attribution */}
          <div className="px-5 py-3 border-t border-white/5 bg-[#050507]/20 flex items-center justify-between text-[11px]">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Developer</span>
            <a 
              href="https://github.com/shamim4s" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors font-bold flex items-center gap-1 active:scale-95"
            >
              <span>Shamim</span>
              <span className="text-[10px] text-slate-500 font-mono">→</span>
            </a>
          </div>

          {/* Sidebar Locked Footer control */}
          <div className="p-4 border-t border-white/5 bg-[#050507]/40 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981] shrink-0"></span>
              <span className="text-[10px] text-slate-400 font-mono truncate">KEYS SECURE</span>
            </div>
            
            <button
              onClick={handleLockSession}
              className="h-7 px-2.5 bg-white/5 hover:bg-white/10 hover:text-white border border-white/10 rounded text-[10px] font-mono font-medium flex items-center gap-1 transition-all cursor-pointer text-slate-400"
              title="Lock dashboard control keys"
            >
              <Lock className="h-3 w-3" />
              LOCK SECTOR
            </button>
          </div>

        </div>

        {/* Primary Screen Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[#050506]/95 relative z-10">
          
          {/* Header Dashboard status band */}
          <header className="px-6 py-4 border-b border-white/5 bg-[#0A0A0C]/40 backdrop-blur-md flex items-center justify-between gap-4 shrink-0">
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-white tracking-tight truncate uppercase">
                {activeTab === 'dashboard' ? 'Sync Cockpit Monitor' :
                 activeTab === 'folders' ? 'Sync path indexes' :
                 activeTab === 'providers' ? 'Cloud Linkings Console' :
                 activeTab === 'logs' ? 'Audit Execution Log terminal' :
                 activeTab === 'conflicts' ? 'Checksum Discrepancy Registry' :
                 'System preferences'}
              </h1>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-400 font-mono shrink-0 select-none">
              <span>DAEMON:</span>
              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-md font-bold text-[9px] flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981] animate-pulse"></span>
                ACTIVE
              </span>
            </div>
          </header>

          {/* Sub-panels router */}
          <main className="flex-1 overflow-y-auto p-6">
            {activeTab === 'dashboard' && (
              <DashboardView 
                providers={providers}
                triggerGlobalSync={triggerGlobalSync}
                syncStats={syncStats}
                queue={queue}
                onTogglePause={handleTogglePause}
              />
            )}

            {activeTab === 'folders' && (
              <FoldersView 
                folders={folders}
                providers={providers}
                onAddFolder={handleAddFolder}
                onDeleteFolder={handleDeleteFolder}
                onToggleFolder={handleToggleFolder}
              />
            )}

            {activeTab === 'providers' && (
              <ProvidersView 
                providers={providers}
                onConnect={handleConnectProvider}
                onDisconnect={handleDisconnectProvider}
              />
            )}

            {activeTab === 'logs' && (
              <LogsView 
                logs={logs}
                onClearLogs={handleClearLogs}
                refreshLogs={fetchQueueAndLogs}
              />
            )}

            {activeTab === 'conflicts' && (
              <ConflictsView 
                conflicts={conflicts}
                onResolveConflict={handleResolveConflict}
                refreshConflicts={fetchConflicts}
              />
            )}

            {activeTab === 'settings' && preferences && (
              <SettingsView 
                preferences={preferences}
                onUpdatePreferences={handleUpdatePreferences}
                folders={folders}
                onUpdateFolderSchedule={handleUpdateFolderSchedule}
              />
            )}
          </main>

        </div>

      </div>
    </div>
  );
}
