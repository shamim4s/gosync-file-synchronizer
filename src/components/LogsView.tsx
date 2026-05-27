import { useState } from 'react';
import { Terminal, Search, Trash2, RefreshCw, Layers, Download } from 'lucide-react';
import { SyncLog } from '../types';

interface LogsViewProps {
  logs: SyncLog[];
  onClearLogs: () => Promise<void>;
  refreshLogs: () => Promise<void>;
}

export default function LogsView({ logs, onClearLogs, refreshLogs }: LogsViewProps) {
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [loading, setLoading] = useState(false);

  const handleRefresh = async () => {
    setLoading(true);
    await refreshLogs();
    setLoading(false);
  };

  const filteredLogs = logs.filter(log => {
    const matchesSearch = log.message.toLowerCase().includes(search.toLowerCase()) || 
      (log.folderName && log.folderName.toLowerCase().includes(search.toLowerCase())) ||
      (log.fileName && log.fileName.toLowerCase().includes(search.toLowerCase()));
    
    const matchesLevel = levelFilter === 'all' || log.level === levelFilter;
    
    return matchesSearch && matchesLevel;
  });

  const handleExportLogs = () => {
    try {
      const logsText = filteredLogs.map(log => {
        const time = new Date(log.timestamp).toISOString();
        const level = log.level.toUpperCase().padEnd(5);
        const folder = log.folderName ? ` [Folder: ${log.folderName}]` : '';
        const file = log.fileName ? ` [File: ${log.fileName}]` : '';
        const provider = log.providerType ? ` [Cloud: ${log.providerType}]` : '';
        return `[${time}] ${level} - ${log.message}${folder}${file}${provider}`;
      }).join('\r\n');

      const blob = new Blob([logsText], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `gosync_audit_logs_${new Date().toISOString().slice(0, 10)}.txt`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export logs:", err);
    }
  };

  return (
    <div className="space-y-4 font-sans max-w-full text-slate-200">
      
      {/* Upper options Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-[13px] font-bold text-slate-400 uppercase tracking-widest">Sync Execution Logs</h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Audit trail of scanned checksum blocks, watched actions, local copies, and transfers.
          </p>
        </div>
        
        {/* Actions buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            disabled={loading}
            className="h-8 px-3 bg-white/5 hover:bg-white/10 text-slate-300 border border-white/5 hover:border-white/10 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all font-sans uppercase tracking-wide text-[10px]"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            onClick={handleExportLogs}
            disabled={filteredLogs.length === 0}
            className="h-8 px-3 bg-indigo-505 bg-indigo-600/15 hover:bg-indigo-600/25 text-indigo-400 border border-indigo-500/10 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all font-sans uppercase tracking-wide text-[10px] disabled:opacity-40 disabled:cursor-not-allowed"
            title="Export viewable audit logs to a local .txt file"
          >
            <Download className="h-3 w-3" />
            Export Logs
          </button>
          
          <button
            onClick={onClearLogs}
            className="h-8 px-3 bg-red-500/15 hover:bg-red-500/20 text-red-400 border border-red-500/10 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all font-sans uppercase tracking-wide text-[10px]"
          >
            <Trash2 className="h-3 w-3" />
            Clear Trails
          </button>
        </div>
      </div>

      {/* Filter and search row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search sync logs (by file, directory, or action)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-4 text-xs bg-white/[0.04] border border-white/10 rounded-lg text-slate-202 focus:outline-none focus:border-indigo-500 placeholder-slate-600 font-sans"
          />
        </div>

        <div className="relative">
          <Layers className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500 pointer-events-none" />
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="w-full h-9 pl-9 pr-4 text-xs bg-[#0b0b0e] border border-white/10 rounded-lg text-slate-300 focus:outline-none focus:border-indigo-500 font-mono text-[11px] font-bold"
          >
            <option value="all" className="bg-[#0b0b0e] text-slate-350">Filter: All Severity Levels</option>
            <option value="info" className="bg-[#0b0b0e] text-emerald-400">Severity: INFO Logs</option>
            <option value="warn" className="bg-[#0b0b0e] text-amber-400">Severity: WARNING Logs</option>
            <option value="error" className="bg-[#0b0b0e] text-red-400">Severity: ERROR Logs</option>
          </select>
        </div>
      </div>

      {/* Detailed LOG BOX */}
      <div className="bg-[#050506] text-slate-300 rounded-2xl border border-white/5 shadow-inner overflow-hidden flex flex-col h-[420px] max-w-full">
        <div className="px-4 py-2.5 bg-white/[0.02] border-b border-white/5 flex items-center justify-between text-[11px] font-mono font-medium text-slate-500">
          <div className="flex items-center gap-2">
            <Terminal className="h-3.5 w-3.5 text-indigo-500 animate-pulse" />
            <span className="uppercase font-bold tracking-widest text-[9.5px]">GoSync Logger Audit Station</span>
          </div>
          <div className="text-[9.5px] uppercase font-bold tracking-widest">sqlite_wal_active: true</div>
        </div>

        <div className="p-4 flex-1 overflow-y-auto font-mono text-xs space-y-2 leading-relaxed max-w-full">
          {filteredLogs.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-600 p-8 font-sans">
              <Terminal className="h-10 w-10 text-slate-800 mb-2" />
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Empty log registers</h4>
              <p className="text-[10px] text-slate-600 mt-1 max-w-[280px]">
                No matching log entries to display. Adjust your text search parameters or run a force checksum scan.
              </p>
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div 
                key={log.id} 
                className="flex items-start gap-3 border-b border-white/[0.02] pb-2 hover:bg-white/[0.01] transition-colors max-w-full overflow-hidden"
              >
                {/* Time */}
                <span className="text-slate-600 shrink-0 select-none text-[10px] mt-0.5">
                  [{new Date(log.timestamp).toLocaleTimeString()}]
                </span>

                {/* Level Tag */}
                <span className={`shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded leading-none select-none uppercase ${
                    log.level === 'error' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                    log.level === 'warn' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                    'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                }`}>
                  {log.level.toUpperCase()}
                </span>

                {/* Log message */}
                <div className="min-w-0 flex-1 break-words font-mono text-xs">
                  <span className="text-slate-300 font-mono text-xs">{log.message}</span>
                  {(log.folderName || log.fileName) && (
                    <div className="flex items-center gap-2.5 text-[9px] text-slate-500 mt-1 uppercase font-bold tracking-wider select-none font-sans">
                      {log.folderName && (
                        <span>Dir: {log.folderName}</span>
                      )}
                      {log.fileName && (
                        <span>File: {log.fileName}</span>
                      )}
                      {log.providerType && (
                        <span>Cloud: {log.providerType.toUpperCase()}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

    </div>
  );
}
