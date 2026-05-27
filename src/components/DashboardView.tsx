import { useState, useEffect } from 'react';
import { 
  RefreshCw, Cloud, Database, Activity, FileCheck, CheckCircle2,
  FolderSync, ArrowUpCircle, ArrowDownCircle, Network, FlameKindling, HelpCircle,
  Pause, Play
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CloudProvider, QueueItem, SyncStats } from '../types';

interface DashboardViewProps {
  providers: CloudProvider[];
  triggerGlobalSync: () => void;
  syncStats: SyncStats;
  queue: QueueItem[];
  onTogglePause: () => Promise<void>;
}

export default function DashboardView({ providers, triggerGlobalSync, syncStats, queue, onTogglePause }: DashboardViewProps) {
  const connectedProviders = providers.filter(p => p.connected);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatSpeed = (bytesPerSec: number): string => {
    return `${formatBytes(bytesPerSec)}/s`;
  };

  return (
    <div className="space-y-6 font-sans text-slate-200">
      
      {/* Dashboard Section Title and Global Controls Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-white/[0.04]">
        <div>
          <h2 className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">Active Sync Cockpit</h2>
          <p className="text-xs text-slate-400 mt-1 leading-normal">
            Checksum differential analytics, storage volumes, and simulated local-to-cloud streams.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {syncStats.engineState === 'paused' && (
            <span className="text-[9px] font-mono font-bold px-2 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-lg uppercase tracking-wider animate-pulse select-none">
              Worker Pool Blocked (Paused)
            </span>
          )}
          
          <button
            id="global-pause-btn"
            onClick={onTogglePause}
            disabled={queue.length === 0 && syncStats.engineState !== 'paused'}
            className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all border shrink-0 ${
              syncStats.engineState === 'paused'
                ? 'bg-amber-500/15 text-amber-500 border-amber-500/20 hover:bg-amber-500/25 shadow-[0_0_15px_rgba(245,158,11,0.15)] animate-pulse'
                : 'bg-white/5 text-slate-300 border-white/5 hover:bg-white/10 hover:border-white/10 disabled:opacity-45 disabled:cursor-not-allowed'
            }`}
            title={syncStats.engineState === 'paused' ? 'Resume thread pools execution' : 'Pause all active task processing'}
          >
            {syncStats.engineState === 'paused' ? (
              <>
                <Play className="h-3 w-3 fill-current" />
                <span>Resume Sync</span>
              </>
            ) : (
              <>
                <Pause className="h-3 w-3 fill-current" />
                <span>Pause All</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Upper Status Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* Connection Speed card */}
        <div className="bg-white/[0.03] backdrop-blur-md p-5 rounded-2xl border border-white/5 shadow-xl flex items-center gap-4 hover:bg-white/[0.05] transition-all duration-300">
          <div className="h-11 w-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <Activity className={`h-5 w-5 ${syncStats.engineState === 'syncing' ? 'animate-pulse' : ''}`} />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Sync State</div>
            <div className="text-md font-semibold text-white mt-1 truncate capitalize tracking-tight">
              {syncStats.engineState === 'syncing' ? 'Syncing...' : syncStats.engineState === 'scanning' ? 'Scanning...' : syncStats.engineState === 'paused' ? 'Paused' : 'Idle'}
            </div>
            {syncStats.engineState === 'syncing' && (
              <span className="text-[10px] text-emerald-400 font-mono font-medium flex items-center gap-1.5 mt-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981] animate-pulse"></span>
                {formatSpeed(syncStats.transferSpeed)}
              </span>
            )}
            {syncStats.engineState === 'paused' && (
              <span className="text-[10px] text-amber-400 font-mono font-medium flex items-center gap-1.5 mt-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shadow-[0_0_8px_#f59e0b] animate-pulse"></span>
                Transfers Standby
              </span>
            )}
            {syncStats.engineState === 'idle' && (
              <span className="text-[10px] text-slate-500 font-mono block mt-0.5 font-medium">Indices locked & secure</span>
            )}
          </div>
        </div>

        {/* Transfer statistics card */}
        <div className="bg-white/[0.03] backdrop-blur-md p-5 rounded-2xl border border-white/5 shadow-xl flex items-center gap-4 hover:bg-white/[0.05] transition-all duration-300">
          <div className="h-11 w-11 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
            <FileCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Transfer Audit</div>
            <div className="text-md font-semibold text-white mt-1 truncate tracking-tight">
              {syncStats.syncedFiles} <span className="text-xs text-slate-450 font-normal text-slate-400">files processed</span>
            </div>
            {syncStats.engineState === 'syncing' && (
              <span className="text-[10px] text-blue-400 font-mono block mt-0.5">
                Queue: {queue.filter(q => q.status === 'running' || q.status === 'queued').length} files remaining
              </span>
            )}
            {syncStats.engineState === 'paused' && (
              <span className="text-[10px] text-amber-400 font-mono block mt-0.5">
                Queue paused: {queue.filter(q => q.status === 'running' || q.status === 'queued').length} tasks on hold
              </span>
            )}
            {syncStats.engineState === 'idle' && (
              <span className="text-[10px] text-slate-500 font-mono block mt-0.5 font-medium">Differential scan idle</span>
            )}
          </div>
        </div>

        {/* Cloud accounts connected card */}
        <div className="bg-white/[0.03] backdrop-blur-md p-5 rounded-2xl border border-white/5 shadow-xl flex items-center gap-4 hover:bg-white/[0.05] transition-all duration-300">
          <div className="h-11 w-11 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
            <Cloud className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Connected Providers</div>
            <div className="text-md font-semibold text-white mt-1 truncate tracking-tight">
              {connectedProviders.length} <span className="text-xs text-slate-400 font-normal">endpoints status</span>
            </div>
            <div className="text-[9px] text-indigo-400 font-mono font-bold flex gap-1 mt-0.5 truncate uppercase tracking-wider">
              {connectedProviders.length > 0 
                ? connectedProviders.map(p => p.type.toUpperCase()).join(', ')
                : 'Configure in accounts'
              }
            </div>
          </div>
        </div>
      </div>

      {/* Primary Action Row */}
      <div className="bg-indigo-650/[0.08] hover:bg-indigo-650/[0.12] transition-colors duration-300 rounded-2xl p-6 border border-indigo-500/20 flex flex-col md:flex-row items-center justify-between gap-4 shadow-lg shadow-indigo-950/20 relative overflow-hidden">
        {/* Cosmic Background accents */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500 rounded-full blur-3xl -mr-16 -mt-16 opacity-[0.06]"></div>
        
        <div className="space-y-1 relative z-10 w-full md:w-auto">
          <h2 className="text-sm font-semibold text-white tracking-tight uppercase">Synchronize Local Indices</h2>
          <p className="text-xs text-slate-400 max-w-lg leading-relaxed">
            Forcing a scan will execute a binary-differential block scan comparing MD5 file checksum hashes of your watched local directories against cloud copies.
          </p>
        </div>
        
        <button
          onClick={triggerGlobalSync}
          disabled={syncStats.engineState !== 'idle' || connectedProviders.length === 0}
          className="w-full md:w-auto h-10 px-6 bg-indigo-600 hover:bg-indigo-550 text-white disabled:bg-[#121216] disabled:text-slate-600 disabled:shadow-none rounded-lg text-xs font-semibold shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0 relative z-10"
        >
          {syncStats.engineState !== 'idle' ? (
             <>
               <span className="h-3 w-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
               Daemon Core Syncing
             </>
          ) : (
            <>
              <RefreshCw className="h-3.5 w-3.5" />
              Force Checksum Scan
            </>
          )}
        </button>
      </div>

      {/* Queue and providers split panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left/Middle Column (Live queue) */}
        <div className="lg:col-span-2 bg-white/[0.03] backdrop-blur-md rounded-2xl border border-white/5 shadow-xl overflow-hidden flex flex-col min-h-[400px]">
          <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)] animate-pulse"></span>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Live Sync Queue</h3>
            </div>
            {queue.length > 0 && (
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded">
                Active Queue: {queue.length} Tasks
              </span>
            )}
          </div>

          <div className="p-5 flex-1 flex flex-col justify-center min-h-[300px]">
            {queue.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center p-8">
                <div className="h-12 w-12 rounded-full bg-white/[0.03] border border-white/5 flex items-center justify-center text-emerald-400/80 mb-3 shrink-0">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <h4 className="text-xs font-semibold text-slate-200">Local indices matching</h4>
                <p className="text-[11px] text-slate-500 max-w-[280px] mt-1.5 leading-relaxed">
                  The local fsnotify file watchers are listening for native file adjustments. The sync queue is currently empty.
                </p>
              </div>
            ) : (
              <div className="space-y-4 max-h-[365px] overflow-y-auto pr-1">
                <AnimatePresence mode="popLayout">
                  {queue.map((item) => (
                    <motion.div 
                      key={item.id}
                      initial={{ opacity: 0, y: 12, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95, y: -8 }}
                      transition={{ duration: 0.25 }}
                      layout
                      className="p-4 bg-white/[0.02] hover:bg-white/[0.04] border border-white/5 rounded-xl flex flex-col gap-3 transition-all"
                    >
                      <div className="flex items-center justify-between gap-3 min-w-0">
                        
                        {/* File details */}
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.direction === 'cloud_to_local' ? (
                            <div className="h-8 w-8 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center justify-center shrink-0">
                              <ArrowDownCircle className="h-4 w-4" />
                            </div>
                          ) : item.direction === 'local_to_backup' ? (
                            <div className="h-8 w-8 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
                              <Database className="h-4 w-4" />
                            </div>
                          ) : (
                            <div className="h-8 w-8 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center shrink-0">
                              <ArrowUpCircle className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-200 truncate font-sans">{item.fileName}</div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[9px] text-slate-500 uppercase tracking-widest font-mono font-bold leading-none">{item.action}</span>
                              <span className="text-[10px] text-slate-600">•</span>
                              <span className="text-[9px] text-slate-400 font-mono leading-none">{formatBytes(item.size)}</span>
                              <span className="text-[10px] text-slate-600">•</span>
                              <span className="text-[9px] text-slate-400 truncate max-w-[124px] font-mono leading-none">{item.folderName}</span>
                            </div>
                          </div>
                        </div>

                        {/* Speed & status */}
                        <div className="text-right shrink-0">
                          <div className="text-xs font-bold text-slate-200 font-mono">
                            {item.status === 'running' ? `${item.progress}%` : item.status === 'completed' ? '100%' : 'Queued'}
                          </div>
                          {item.status === 'running' && (
                            <div className="text-[10px] text-indigo-400 mt-1 font-mono font-semibold">
                              {formatSpeed(item.speed)}
                            </div>
                          )}
                          {item.status === 'queued' && (
                            <span className="inline-block text-[9px] font-bold text-slate-400 bg-white/5 border border-white/5 px-2 py-0.5 rounded font-mono uppercase tracking-wider mt-1">
                              STANDBY
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Progress thin bar */}
                      <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all duration-300 ${item.direction === 'local_to_backup' ? 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.5)]' : 'bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)]'}`}
                          style={{ width: `${item.progress}%` }}
                        ></div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* Right side panel (Quota usage visualizer) */}
        <div className="bg-white/[0.03] backdrop-blur-md rounded-2xl border border-white/5 shadow-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-indigo-400" />
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Cloud Storage Index</h3>
            </div>
          </div>

          <div className="p-5 flex-1 flex flex-col space-y-5">
            {connectedProviders.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
                <Cloud className="h-8 w-8 text-slate-600 mb-2" />
                <h4 className="text-[11px] font-semibold text-slate-400">No cloud linkages</h4>
                <p className="text-[10px] text-slate-500 mt-1 max-w-[160px] leading-relaxed">
                  Authorize cloud drive accounts in the accounts manager panel to map folder sync structures.
                </p>
              </div>
            ) : (
              <div className="space-y-5 flex-1">
                {connectedProviders.map((prov) => {
                  const quotaPercent = parseFloat(((prov.quotaUsed / prov.quotaTotal) * 100).toFixed(1));
                  return (
                    <div key={prov.id} className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className={`inline-block font-mono text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${
                            prov.type === 'gdrive' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                            prov.type === 'onedrive' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                            'bg-violet-500/10 text-violet-400 border border-violet-500/20'
                          }`}>
                            {prov.type.toUpperCase()}
                          </span>
                          <span className="font-semibold text-slate-200 truncate max-w-[120px]">{prov.name}</span>
                        </div>
                        <span className="text-slate-400 text-xs font-mono font-semibold">{quotaPercent}%</span>
                      </div>
                      
                      <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${
                            prov.type === 'gdrive' ? 'bg-emerald-500 shadow-[0_0_6px_#10b981]' :
                            prov.type === 'onedrive' ? 'bg-blue-500 shadow-[0_0_6px_#3b82f6]' :
                            'bg-violet-500 shadow-[0_0_6px_#8b5cf6]'
                          }`}
                          style={{ width: `${quotaPercent}%` }}
                        ></div>
                      </div>
                      
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                        <span>Used: {formatBytes(prov.quotaUsed)}</span>
                        <span>Total: {formatBytes(prov.quotaTotal)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            
            <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl flex gap-2.5">
              <HelpCircle className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" />
              <div className="text-[10px] text-slate-400 leading-normal">
                <strong>Storage Note:</strong> Quota metrics are synced using official platform API parameters and reflect cloud server-side usage indexes natively.
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
