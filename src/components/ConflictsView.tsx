import { useState } from 'react';
import { 
  AlertTriangle, Check, RefreshCw, FileText, Globe, Eye, ArrowRight, ShieldAlert, Sparkles, HelpCircle
} from 'lucide-react';
import { SyncConflict } from '../types';

interface ConflictsViewProps {
  conflicts: SyncConflict[];
  onResolveConflict: (id: string, choice: 'local' | 'remote') => Promise<void>;
  refreshConflicts: () => Promise<void>;
}

export default function ConflictsView({ conflicts, onResolveConflict, refreshConflicts }: ConflictsViewProps) {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'pending' | 'resolved'>('pending');

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const handleResolve = async (id: string, choice: 'local' | 'remote') => {
    setLoadingId(`${id}_${choice}`);
    try {
      await onResolveConflict(id, choice);
    } catch (err) {
      alert("Failed resolving conflict with daemon service.");
    } finally {
      setLoadingId(null);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshConflicts();
    setRefreshing(false);
  };

  const filteredConflicts = conflicts.filter(c => {
    if (activeFilter === 'pending') return c.status === 'pending';
    if (activeFilter === 'resolved') return c.status === 'resolved';
    return true;
  });

  return (
    <div className="space-y-6 font-sans text-slate-200">
      
      {/* Header section with instructions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-[13px] font-bold text-slate-400 uppercase tracking-widest">MD5 Checksum Discrepancies</h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Local copy blocks failed matching remote file checksum arrays. Select the master version repository target below to resolve conflicts.
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="self-start sm:self-auto h-8 px-3 bg-white/5 hover:bg-white/10 text-slate-300 border border-white/5 hover:border-white/10 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all font-sans uppercase tracking-wide text-[10px]"
        >
          <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
          Re-scan Indices
        </button>
      </div>

      {/* Filter and overview banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/[0.02] border border-white/5 p-4 rounded-2xl">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-500 animate-pulse" />
          <span className="text-xs font-semibold text-slate-300">
            {conflicts.filter(c => c.status === 'pending').length} unresolved checksum mismatches found
          </span>
        </div>

        {/* Tab state toggler */}
        <div className="flex items-center gap-1 bg-black/34 bg-slate-950 p-1 border border-white/5 rounded-lg self-start">
          <button
            onClick={() => setActiveFilter('pending')}
            className={`px-3 py-1 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer ${
              activeFilter === 'pending' 
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 shadow-sm' 
                : 'text-slate-500 hover:text-slate-350'
            }`}
          >
            Pending ({conflicts.filter(c => c.status === 'pending').length})
          </button>
          <button
            onClick={() => setActiveFilter('resolved')}
            className={`px-3 py-1 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer ${
              activeFilter === 'resolved' 
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm' 
                : 'text-slate-500 hover:text-slate-350'
            }`}
          >
            Resolved ({conflicts.filter(c => c.status === 'resolved').length})
          </button>
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1 text-[11px] font-bold uppercase rounded-md transition-all cursor-pointer ${
              activeFilter === 'all' 
                ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 shadow-sm' 
                : 'text-slate-500 hover:text-slate-350'
            }`}
          >
            All Registers ({conflicts.length})
          </button>
        </div>
      </div>

      {/* Main conflicts layout */}
      <div className="space-y-4">
        {filteredConflicts.length === 0 ? (
          <div className="bg-[#050506] border border-white/5 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
            <Check className="h-10 w-10 text-emerald-500 bg-emerald-500/10 border border-emerald-500/20 rounded-full p-2 mb-3 shadow-[0_0_15px_rgba(16,185,129,0.2)]" />
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-widest">No matching conflicts</h4>
            <p className="text-[11px] text-slate-500 max-w-[340px] mt-1.5 leading-relaxed">
              Indices match completely. Run a force checksum scan on the dashboard if you suspect physical local modifications have occurred recursively.
            </p>
          </div>
        ) : (
          filteredConflicts.map((conflict) => (
            <div 
              key={conflict.id} 
              className={`bg-[#060608] hover:bg-[#08080c] transition-all duration-300 border rounded-2xl p-5 relative overflow-hidden flex flex-col gap-4 ${
                conflict.status === 'resolved' ? 'border-emerald-500/10' : 'border-white/5'
              }`}
            >
              
              {/* Top Row with File Name & folder */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-white/[0.04] min-w-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 border ${
                    conflict.status === 'resolved' 
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                      : 'bg-amber-500/10 border-amber-500/20 text-amber-500'
                  }`}>
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-semibold text-slate-100 font-sans truncate">{conflict.fileName}</h4>
                    <p className="text-[9.5px] text-slate-500 font-mono mt-0.5 truncate uppercase">
                      Path Pairing: {conflict.folderName} ({conflict.id})
                    </p>
                  </div>
                </div>

                {/* Status tag */}
                <div className="shrink-0">
                  {conflict.status === 'resolved' ? (
                    <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase tracking-wider font-mono">
                      <Check className="h-2.5 w-2.5" /> Resolved (Kept {conflict.resolution})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 uppercase tracking-wider font-mono">
                      Mismatch Pending
                    </span>
                  )}
                </div>
              </div>

              {/* SidebySide Comparison Panels */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Local Copy Panel */}
                <div className="bg-white/[0.01] border border-white/5 rounded-xl p-3.5 space-y-3 relative hover:border-white/10 transition-colors">
                  <div className="flex items-center gap-2 text-slate-400">
                    <FileText className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-wider">Local Workstation Copy</span>
                  </div>

                  <div className="space-y-1.5 font-mono text-[11px] text-slate-400">
                    <div className="flex justify-between">
                      <span className="text-slate-600">File Path:</span>
                      <span className="text-slate-300 truncate max-w-[190px]" title={conflict.localPath}>
                        {conflict.localPath}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Size Index:</span>
                      <span className="text-slate-200 font-bold">{formatBytes(conflict.localSize)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Last Modified:</span>
                      <span className="text-slate-200">{new Date(conflict.localTime).toLocaleString()}</span>
                    </div>
                    <div className="flex flex-col gap-1 pt-1.5 border-t border-white/[0.03] mt-1.5">
                      <span className="text-slate-600">MD5 Checksum Block:</span>
                      <span className="text-indigo-400 font-mono text-[10px] bg-indigo-950/20 px-2 py-0.5 rounded border border-indigo-900/10 select-all truncate">
                        {conflict.checksumLocal}
                      </span>
                    </div>
                  </div>

                  {conflict.status === 'pending' && (
                    <button
                      onClick={() => handleResolve(conflict.id, 'local')}
                      disabled={loadingId !== null}
                      className="w-full mt-3 h-8 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer transition-all"
                    >
                      {loadingId === `${conflict.id}_local` ? (
                        <span className="h-3 w-3 border-2 border-white/20 border-t-white rounded-full animate-spin"></span>
                      ) : (
                        <>
                          <Check className="h-3 w-3" /> Keep Local Version
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Remote Copy Panel */}
                <div className="bg-white/[0.01] border border-white/5 rounded-xl p-3.5 space-y-3 relative hover:border-white/10 transition-colors">
                  <div className="flex items-center gap-2 text-slate-400">
                    <Globe className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-wider">Cloud Drive Replica</span>
                  </div>

                  <div className="space-y-1.5 font-mono text-[11px] text-slate-400">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Target Path:</span>
                      <span className="text-slate-300 truncate max-w-[190px]" title={conflict.remotePath}>
                        {conflict.remotePath}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Size Index:</span>
                      <span className="text-slate-200 font-bold">{formatBytes(conflict.remoteSize)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Last Synced:</span>
                      <span className="text-slate-200">{new Date(conflict.remoteTime).toLocaleString()}</span>
                    </div>
                    <div className="flex flex-col gap-1 pt-1.5 border-t border-white/[0.03] mt-1.5">
                      <span className="text-slate-600">MD5 Checksum Block:</span>
                      <span className="text-blue-400 font-mono text-[10px] bg-blue-950/20 px-2 py-0.5 rounded border border-blue-900/10 select-all truncate">
                        {conflict.checksumRemote}
                      </span>
                    </div>
                  </div>

                  {conflict.status === 'pending' && (
                    <button
                      onClick={() => handleResolve(conflict.id, 'remote')}
                      disabled={loadingId !== null}
                      className="w-full mt-3 h-8 bg-white/5 hover:bg-white/10 disabled:opacity-50 text-slate-200 border border-white/10 hover:border-white/20 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer transition-all"
                    >
                      {loadingId === `${conflict.id}_remote` ? (
                        <span className="h-3 w-3 border-2 border-white/20 border-t-white rounded-full animate-spin"></span>
                      ) : (
                        <>
                          <Check className="h-3 w-3" /> Keep Remote Version
                        </>
                      )}
                    </button>
                  )}
                </div>

              </div>

              {conflict.status === 'resolved' && (
                <div className="text-[10px] font-mono text-slate-500 uppercase flex items-center gap-1">
                  <span className="text-emerald-400 font-bold shrink-0">resolved_event:</span>
                  <span>Database mapping finalized on {new Date(conflict.resolvedAt!).toLocaleString()}. Lock state synced.</span>
                </div>
              )}

            </div>
          ))
        )}
      </div>

      {/* Info Tip block */}
      <div className="p-4 bg-white/[0.01] border border-white/5 rounded-2xl flex gap-3">
        <HelpCircle className="h-4.5 w-4.5 text-indigo-400 shrink-0 mt-0.5" />
        <div className="text-[11px] text-slate-500 leading-relaxed font-mono">
          <strong>Differential Conflict Rule:</strong> When checksum checks report errors, the engine locks the thread loop for that specific target path, preventing overlay errors. Choosing local or remote updates local sector caches instantly to restore automated background scanning.
        </div>
      </div>

    </div>
  );
}
