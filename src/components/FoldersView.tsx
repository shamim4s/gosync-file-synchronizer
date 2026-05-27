import React, { useState } from 'react';
import { 
  FolderSync, Plus, Trash2, Folder, ExternalLink, HelpCircle, 
  Settings, Check, X, Shield, ArrowUpDown, ArrowUp, ArrowDown, Database, Eye
} from 'lucide-react';
import { SyncFolder, CloudProvider, SyncDirection } from '../types';

interface FoldersViewProps {
  folders: SyncFolder[];
  providers: CloudProvider[];
  onAddFolder: (folder: any) => Promise<void>;
  onDeleteFolder: (id: string) => Promise<void>;
  onToggleFolder: (id: string) => Promise<void>;
}

export default function FoldersView({ folders, providers, onAddFolder, onDeleteFolder, onToggleFolder }: FoldersViewProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState('');
  const [localPath, setLocalPath] = useState('');
  const [remotePath, setRemotePath] = useState('');
  const [providerId, setProviderId] = useState('');
  const [selectedProviderIds, setSelectedProviderIds] = useState<string[]>([]);
  const [direction, setDirection] = useState<SyncDirection>('bidirectional');
  
  // Custom sync rules
  const [ignorePatterns, setIgnorePatterns] = useState('node_modules, .git, *.tmp, tmp');
  const [backupEnabled, setBackupEnabled] = useState(false);
  const [backupPath, setBackupPath] = useState('');
  const [versioning, setVersioning] = useState(true);
  const [retentionDays, setRetentionDays] = useState(30);

  const [error, setError] = useState<string | null>(null);
  const [submitLoading, setSubmitLoading] = useState(false);

  const connectedProviders = providers.filter(p => p.connected);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name || !localPath || !remotePath || selectedProviderIds.length === 0) {
      setError("Please specify name, paths, and select at least one storage target location.");
      return;
    }

    if (backupEnabled && !backupPath) {
      setError("Please specify a localized backup path destination.");
      return;
    }

    setSubmitLoading(true);
    try {
      await onAddFolder({
        name,
        localPath,
        remotePath,
        providerId: selectedProviderIds[0],
        providerIds: selectedProviderIds,
        direction,
        rules: {
          ignorePatterns: ignorePatterns.split(',').map(s => s.trim()).filter(Boolean),
          backupEnabled,
          backupPath,
          versioning,
          retentionDays: Number(retentionDays)
        }
      });
      // Reset inputs
      setName('');
      setLocalPath('');
      setRemotePath('');
      setProviderId('');
      setSelectedProviderIds([]);
      setDirection('bidirectional');
      setIgnorePatterns('node_modules, .git, *.tmp, tmp');
      setBackupEnabled(false);
      setBackupPath('');
      setShowAddModal(false);
    } catch (err: any) {
      setError(err.message || "Failed configuring sync folder pair.");
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <div className="space-y-6 font-sans text-slate-200">
      
      {/* View Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[13px] font-bold text-slate-400 uppercase tracking-widest">Folder Mappings</h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">Define which local disk directories monitor and sync automatically to remote target buckets.</p>
        </div>
        <button
          onClick={() => {
            if (connectedProviders.length === 0) {
              alert("Ensure you first link at least one cloud accounts database mapping before defining sync directories.");
            } else {
              setShowAddModal(true);
            }
          }}
          className="h-9 px-4 bg-indigo-600 hover:bg-[#5356ec] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all outline-none cursor-pointer shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 font-sans"
        >
          <Plus className="h-4 w-4" />
          Add Folder Pair
        </button>
      </div>

      {/* Main folder card listings */}
      {folders.length === 0 ? (
        <div className="bg-white/[0.03] rounded-2xl border border-white/5 shadow-xl p-12 text-center flex flex-col items-center justify-center">
          <FolderSync className="h-10 w-10 text-slate-600 mb-3 shrink-0" />
          <h4 className="text-xs font-semibold text-slate-300">No folders mapping registered</h4>
          <p className="text-[11px] text-slate-550 mt-1 max-w-sm leading-relaxed">
            There are no local folders configured for cloud replication. Tap "Add Folder Pair" to define paths and rules to launch matching engines.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {folders.map(fld => {
            const matchedProv = providers.find(p => p.id === fld.providerId);
            return (
              <div key={fld.id} className="bg-white/[0.03] backdrop-blur-md rounded-2xl border border-white/5 shadow-xl overflow-hidden hover:bg-white/[0.04] transition-all">
                <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 font-sans">
                  
                  {/* Left Column (Paths detailed) */}
                  <div className="space-y-3.5 min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500/10 to-blue-500/10 border border-white/5 flex items-center justify-center shrink-0">
                        <Folder className="h-4.5 w-4.5 text-indigo-400" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wide truncate">{fld.name}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`inline-flex items-center gap-1 text-[9px] font-mono font-bold px-2 py-0.5 rounded uppercase ${
                            fld.direction === 'bidirectional' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' :
                            fld.direction === 'upload' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                            'bg-violet-500/10 text-violet-400 border border-violet-500/20'
                          }`}>
                            {fld.direction === 'bidirectional' ? (
                              <>
                                <ArrowUpDown className="h-2.5 w-2.5" />
                                Bidirectional
                              </>
                            ) : fld.direction === 'upload' ? (
                              <>
                                <ArrowUp className="h-2.5 w-2.5" />
                                Local to Cloud
                              </>
                            ) : (
                              <>
                                <ArrowDown className="h-2.5 w-2.5" />
                                Cloud to Local
                              </>
                            )}
                          </span>

                          <span className="text-[10px] text-slate-700 font-mono">•</span>
                          
                          <span className="text-[10px] text-slate-400 font-mono truncate font-medium inline-flex flex-wrap items-center gap-1">
                            {(() => {
                              const targetIds = fld.providerIds && fld.providerIds.length > 0 ? fld.providerIds : (fld.providerId ? [fld.providerId] : []);
                              if (targetIds.length === 0) return <span className="text-red-400 font-semibold">No target storage</span>;
                              
                              return targetIds.map(pId => {
                                const provObj = providers.find(p => p.id === pId);
                                if (!provObj) return null;
                                return (
                                  <span key={pId} className="inline-flex items-center gap-0.5 bg-indigo-500/10 hover:bg-indigo-500/15 border border-indigo-500/20 px-1.5 py-0.5 rounded text-[9px] text-indigo-300 font-bold uppercase transition-all">
                                    {provObj.name}
                                  </span>
                                );
                              });
                            })()}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Path directories grid comparison */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono text-slate-500 bg-[#030304]/30 p-2.5 rounded-lg border border-white/5">
                      <div className="truncate flex items-center gap-1">
                        <span className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest leading-normal mb-0.5 inline-block shrink-0">local:</span>
                        <span className="text-slate-300 truncate font-mono ml-1">{fld.localPath}</span>
                      </div>
                      <div className="truncate flex items-center gap-1 md:border-l md:border-white/5 md:pl-2.5">
                        <span className="text-[9px] font-semibold text-slate-500 uppercase tracking-widest leading-normal mb-0.5 inline-block shrink-0">cloud:</span>
                        <span className="text-slate-300 truncate font-mono ml-1">{fld.remotePath}</span>
                      </div>
                    </div>

                    {/* Show rules overview */}
                    <div className="flex flex-wrap gap-2 text-[10px] font-medium text-slate-400">
                      {fld.rules.backupEnabled && (
                        <span className="flex items-center gap-1 px-1.5 py-0.5 bg-amber-500/10 border border-amber-500/20 rounded-md text-amber-400 font-mono text-[9px] uppercase font-bold tracking-wider">
                          <Database className="h-3 w-3 text-amber-500 shrink-0" />
                          Redundant Backup Enabled (Retention: {fld.rules.retentionDays} days)
                        </span>
                      )}
                      {fld.rules.ignorePatterns.length > 0 && (
                        <span className="px-1.5 py-0.5 bg-white/5 border border-white/5 text-slate-400 rounded-md font-mono truncate max-w-[280px]">
                          Ignored: {fld.rules.ignorePatterns.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right Column (Control Switches and Actions) */}
                  <div className="flex md:flex-col items-center md:items-end justify-between md:justify-center gap-3 border-t md:border-t-0 border-white/5 pt-3 md:pt-0 shrink-0">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onToggleFolder(fld.id)}
                        className={`h-7 px-2.5 rounded text-[10px] font-mono font-bold border transition-all cursor-pointer uppercase ${
                          fld.enabled 
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20' 
                            : 'bg-white/5 text-slate-500 border-white/5 hover:bg-white/10'
                        }`}
                      >
                        {fld.enabled ? '● ACTIVE ENGINE' : '○ ENGINE OFF'}
                      </button>

                      <button
                        onClick={() => onDeleteFolder(fld.id)}
                        className="h-7 w-7 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded flex items-center justify-center transition-all cursor-pointer"
                        title="Delete folder sync profile"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="text-[10px] text-slate-550 font-mono">
                      Last sync: {fld.lastSyncTime ? new Date(fld.lastSyncTime).toLocaleTimeString() : 'Never Synced'}
                    </div>
                  </div>

                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sync folder Modal Popover overlay */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030304]/70 backdrop-blur-md p-4">
          <div className="bg-[#0b0b0e] border border-white/10 rounded-2xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto font-sans text-slate-200">
            
            <div className="px-6 py-4.5 border-b border-white/5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">Configure Sync Folders</h3>
              <button 
                onClick={() => setShowAddModal(false)}
                className="h-8 w-8 hover:bg-white/5 rounded-lg flex items-center justify-center transition-all cursor-pointer text-slate-500 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-5">
              
              {/* Folder metadata Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none font-mono">Sync Profile Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Workspace Document Sync"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-550 text-xs placeholder-slate-600"
                  />
                </div>
                
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none font-mono">
                    Select Target Storages (Multi-Store Supported)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[120px] overflow-y-auto p-2.5 bg-white/[0.02] border border-white/10 rounded-lg">
                    {connectedProviders.map(p => {
                      const isSelected = selectedProviderIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedProviderIds(selectedProviderIds.filter(id => id !== p.id));
                            } else {
                              setSelectedProviderIds([...selectedProviderIds, p.id]);
                            }
                          }}
                          className={`flex items-center gap-2 p-2 border rounded-lg text-left text-xs transition-all cursor-pointer ${
                            isSelected 
                              ? 'bg-indigo-600/15 border-indigo-500/50 text-slate-100 font-bold' 
                              : 'bg-white/[0.02] border-white/10 text-slate-400 hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className={`h-3.5 w-3.5 rounded border border-white/30 flex items-center justify-center shrink-0 ${
                            isSelected ? 'bg-indigo-600 border-indigo-500 text-white' : ''
                          }`}>
                            {isSelected && <Check className="h-2.5 w-2.5 stroke-[3px]" />}
                          </div>
                          <span className="truncate flex-1">
                            {p.name} <span className="text-[9px] opacity-70">({p.type === 'shared_location' ? 'Local network' : p.type.toUpperCase()})</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Local and remote directories */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-404 uppercase tracking-widest leading-none font-mono">Watched Local Directory</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. /Users/name/Documents/Work"
                    value={localPath}
                    onChange={(e) => setLocalPath(e.target.value)}
                    className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-550 text-xs font-mono placeholder-slate-600"
                  />
                </div>
                
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-404 uppercase tracking-widest leading-none font-mono">Cloud Target Folder</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CloudSync_Workspace"
                    value={remotePath}
                    onChange={(e) => setRemotePath(e.target.value)}
                    className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-550 text-xs font-mono placeholder-slate-600"
                  />
                </div>
              </div>

              {/* Direction & Excludes */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5 md:col-span-1">
                  <label className="text-[10px] font-bold text-slate-404 uppercase tracking-widest leading-none font-mono">Synchronization Mode</label>
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as SyncDirection)}
                    className="w-full h-10 px-2 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-505 text-xs font-bold text-indigo-400 font-mono"
                  >
                    <option value="bidirectional" className="bg-[#0B0B0E]">Two-Way (Bidirectional)</option>
                    <option value="upload" className="bg-[#0B0B0E]">Upload Only (Local to Cloud)</option>
                    <option value="download" className="bg-[#0B0B0E]">Download Only (Cloud to Local)</option>
                  </select>
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-[10px] font-bold text-slate-404 uppercase tracking-widest leading-none font-mono">File Ignore Filter patterns</label>
                  <input
                    type="text"
                    placeholder="node_modules, .git, *.tmp"
                    value={ignorePatterns}
                    onChange={(e) => setIgnorePatterns(e.target.value)}
                    className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-550 text-xs font-mono placeholder-slate-600"
                  />
                </div>
              </div>

              {/* Redundant Backup Checkbox */}
              <div className="pt-4 border-t border-white/5 space-y-4">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="backup_toggle"
                    checked={backupEnabled}
                    onChange={(e) => setBackupEnabled(e.target.checked)}
                    className="h-4.5 w-4.5 bg-white/[0.04] border border-white/10 focus:ring-offset-[#0B0B0E] rounded text-indigo-600 focus:ring-indigo-555 mt-0.5 shrink-0 accent-indigo-600 font-mono"
                  />
                  <div>
                    <label htmlFor="backup_toggle" className="text-xs font-bold text-slate-200 flex items-center gap-1.5 uppercase tracking-wide">
                      <Shield className="h-4 w-4 text-amber-500" />
                      Create Redundant Secondary Backup Copy
                    </label>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed font-mono">
                      Check this to mirror replicated files into an additional offline storage pool path instantly on detection.
                    </p>
                  </div>
                </div>

                {backupEnabled && (
                  <div className="space-y-4 p-4 bg-white/[0.01] border border-white/5 rounded-2xl">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-455 uppercase tracking-widest leading-none font-mono">Target Backup Drive/Directory</label>
                      <input
                        type="text"
                        required={backupEnabled}
                        placeholder="e.g. /Volumes/BackupDisk/SyncMirror"
                        value={backupPath}
                        onChange={(e) => setBackupPath(e.target.value)}
                        className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-555 text-xs font-mono placeholder-slate-600"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4 font-sans">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="version_toggle"
                          checked={versioning}
                          onChange={(e) => setVersioning(e.target.checked)}
                          className="h-4 w-4 rounded border-white/10 text-indigo-505 bg-white/[0.04] accent-indigo-505 font-mono"
                        />
                        <label htmlFor="version_toggle" className="text-xs text-slate-400 font-medium font-sans">Keep Timestamped Versions</label>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="text-xs text-slate-400 font-medium shrink-0 font-sans">Retention Cycle:</label>
                        <input
                          type="number"
                          min="1"
                          max="365"
                          value={retentionDays}
                          onChange={(e) => setRetentionDays(Number(e.target.value))}
                          className="w-16 h-8 border border-white/10 bg-white/[0.04] rounded-lg text-center text-xs text-white focus:border-indigo-555 focus:outline-none font-mono"
                        />
                        <span className="text-xs text-slate-500 font-mono">days</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div className="p-3 bg-red-500/10 text-red-400 border border-red-500/20 rounded-lg text-xs leading-relaxed font-semibold">
                  {error}
                </div>
              )}

              {/* Popover footer actions */}
              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-white/5">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-9 px-4 hover:bg-white/5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition-all cursor-pointer font-sans"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitLoading}
                  className="h-9 px-4 bg-indigo-600 hover:bg-indigo-550 text-white rounded-lg text-xs font-semibold shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-slate-800 disabled:text-slate-550"
                >
                  {submitLoading ? (
                    <span className="h-3 w-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  ) : (
                    'Register Folder pair'
                  )}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}
    </div>
  );
}
