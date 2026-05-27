import React, { useState } from 'react';
import { 
  Cloud, Plus, HelpCircle, CheckCircle2, AlertTriangle, KeyRound, 
  Trash2, X, Check
} from 'lucide-react';
import { CloudProvider } from '../types';

interface ProvidersViewProps {
  providers: CloudProvider[];
  onConnect: (providerId: string, details: any) => Promise<void>;
  onDisconnect: (providerId: string) => Promise<void>;
}

export default function ProvidersView({ providers, onConnect, onDisconnect }: ProvidersViewProps) {
  const [showAuthModal, setShowAuthModal] = useState<CloudProvider | null>(null);
  const [email, setEmail] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [ipOrComputerName, setIpOrComputerName] = useState('');
  const [sharedFolderName, setSharedFolderName] = useState('');
  
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showAuthModal) return;
    setError(null);

    if (showAuthModal.type === 'shared_location') {
      if (!email || !ipOrComputerName || !sharedFolderName) {
        setError("Please specify account admin name, IP/computer name, and network folder path.");
        return;
      }
    } else {
      if (!email || !clientId || !clientSecret) {
        setError("Please fill out all API OAuth properties.");
        return;
      }
    }

    setLoading(true);
    try {
      await onConnect(showAuthModal.id, { 
        email, 
        clientId, 
        clientSecret,
        ipOrComputerName,
        sharedFolderName
      });
      // Reset
      setEmail('');
      setClientId('');
      setClientSecret('');
      setIpOrComputerName('');
      setSharedFolderName('');
      setShowAuthModal(null);
    } catch (err: any) {
      setError(err.message || "Credential keys failed verifying. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const formatQuota = (bytes: number): string => {
    const gb = bytes / (1024 * 1024 * 1024);
    if (gb >= 500) {
      return `${(gb / 1024).toFixed(1)} TB`;
    }
    return `${gb.toFixed(0)} GB`;
  };

  return (
    <div className="space-y-6 font-sans text-slate-200">
      
      {/* Upper header */}
      <div>
        <h2 className="text-[13px] font-bold text-slate-400 uppercase tracking-widest">Cloud Storage Access Controls</h2>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          Manage multi-cloud credential linkages. All access tokens are locally encrypted using military-grade AES-256-GCM protocols prior to database storage.
        </p>
      </div>

      {/* Grid listing drive connectors */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {providers.map(prov => (
          <div key={prov.id} className="bg-white/[0.03] backdrop-blur-md rounded-2xl border border-white/5 shadow-xl overflow-hidden flex flex-col justify-between hover:bg-white/[0.04] transition-all">
            <div className="p-5 space-y-4">
              
              {/* Provider details */}
              <div className="flex items-start justify-between">
                <div>
                  <span className={`inline-block font-mono text-[9px] font-extrabold px-2 py-0.5 rounded uppercase border ${
                    prov.type === 'gdrive' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                    prov.type === 'onedrive' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                    prov.type === 'dropbox' ? 'bg-[#9146ff]/10 text-violet-400 border-violet-500/20' :
                    'bg-amber-500/10 text-amber-400 border-amber-500/20'
                  }`}>
                    {prov.type === 'shared_location' ? 'SHARED LOCATION' : prov.type.toUpperCase()}
                  </span>
                  <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wide mt-2">{prov.name}</h3>
                </div>
                
                {prov.connected ? (
                  <span className="h-6 w-6 bg-emerald-500/15 text-emerald-400 rounded-full flex items-center justify-center border border-emerald-500/30">
                    <Check className="h-3 w-3" />
                  </span>
                ) : (
                  <span className="h-6 w-6 bg-white/5 text-slate-605 rounded-full flex items-center justify-center border border-white/5">
                    <Cloud className="h-3 w-3 text-slate-400" />
                  </span>
                )}
              </div>

              {/* Status information */}
              <div className="text-xs text-slate-400 font-normal leading-relaxed space-y-2 min-h-[50px] flex flex-col justify-center">
                {prov.connected ? (
                  <>
                    {prov.type === 'shared_location' ? (
                      <>
                        <div className="truncate flex items-center gap-1 font-mono text-[10px] text-slate-350">
                          <span className="text-slate-500 font-bold uppercase text-[9px]">Server/IP:</span>
                          <strong className="text-cyan-400 font-mono text-xs">{prov.ipOrComputerName}</strong>
                        </div>
                        <div className="truncate flex items-center gap-1 font-mono text-[10px] text-slate-350">
                          <span className="text-slate-500 font-bold uppercase text-[9px]">Shared Path:</span>
                          <strong className="text-amber-400 font-mono text-xs">smb://{prov.ipOrComputerName || 'localhost'}/{prov.sharedFolderName}</strong>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="truncate flex items-center gap-1 font-mono text-[10px] text-slate-350">
                          <span className="text-slate-500 font-bold uppercase text-[9px]">Account:</span>
                          <strong className="text-slate-300 font-mono text-xs">{prov.email}</strong>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5">
                          <span className="text-slate-500 font-bold uppercase text-[9px]">Quota size:</span>
                          <span className="text-indigo-400 font-bold">{formatQuota(prov.quotaTotal)}</span>
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {prov.type === 'shared_location'
                      ? 'Local machine share standby. Host credentials unlinked. Synchronization suspended.'
                      : 'Connection standby. Client keys unregistered and unlinked. Autostart triggers suspended.'}
                  </p>
                )}
              </div>

            </div>

            {/* Footer button actions */}
            <div className="px-5 py-3.5 bg-white/[0.01] border-t border-white/5 flex items-center justify-between">
              {prov.connected ? (
                <>
                  <span className="text-[10px] text-slate-550 font-mono font-medium">
                    Linked: {prov.connectedAt ? new Date(prov.connectedAt).toLocaleDateString() : 'Active'}
                  </span>
                  <button
                    onClick={() => onDisconnect(prov.id)}
                    className="h-7 px-3.5 bg-red-500/15 hover:bg-red-500/20 border border-red-550/20 text-red-400 text-[10px] font-bold uppercase rounded flex items-center gap-1 cursor-pointer transition-all"
                  >
                    <Trash2 className="h-3 w-3" />
                    Disconnect
                  </button>
                </>
              ) : (
                <>
                  <span className="text-[10px] text-slate-500 font-mono font-bold tracking-wider">STANDBY</span>
                  <button
                    onClick={() => {
                      if (prov.type === 'shared_location') {
                        setEmail(`admin_user@localnetwork`);
                        setIpOrComputerName('192.168.1.100');
                        setSharedFolderName('SharedProjectDocs');
                      } else {
                        setEmail(`${prov.type}_developer@company.com`);
                        setClientId(`app_id_${prov.type}_${Math.random().toString(36).substr(2, 6)}`);
                        setClientSecret(`client_secret_token_aes256_${Math.random().toString(36).substr(2, 10)}`);
                      }
                      setShowAuthModal(prov);
                    }}
                    className="h-7 px-3 bg-indigo-600 hover:bg-indigo-505 text-white text-[10px] font-bold uppercase rounded flex items-center gap-1 cursor-pointer transition-all shadow-md shadow-indigo-600/20"
                  >
                    <Plus className="h-3 w-3" />
                    Link Provider
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Advisory section */}
      <div className="p-4 bg-amber-500/10 rounded-2xl border border-amber-500/20 flex items-start gap-3">
        <AlertTriangle className="h-4.5 w-4.5 text-amber-500 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wide">Local OAuth Client Security Warning</h4>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            GoSync registers as a standalone client directly with Microsoft, Google, and Dropbox. When specifying authorization keys, your secret tokens NEVER touch any secondary third-party external server. Local config databases are locked behind your bcrypt key hashing master passkey.
          </p>
        </div>
      </div>

      {/* OAuth Register Modal overlays */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030304]/70 backdrop-blur-md p-4">
          <div className="bg-[#0b0b0e] border border-white/10 rounded-2xl shadow-2xl max-w-md w-full font-sans text-slate-200">
            
            <div className="px-6 py-4.5 border-b border-white/10 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">Configure {showAuthModal.name} Access</h3>
              <button 
                onClick={() => setShowAuthModal(null)}
                className="h-8 w-8 hover:bg-white/5 rounded-lg flex items-center justify-center transition-all cursor-pointer text-slate-500 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConnectSubmit} className="p-6 space-y-4">
              <div className="flex flex-col items-center text-center pb-2">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-500/10 mb-2">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wide">
                  {showAuthModal.type === 'shared_location' ? 'Map Local Shared Machine' : 'Assign OAuth2 Client Credentials'}
                </h4>
                <p className="text-[11px] text-slate-500 mt-1 max-w-[280px] leading-relaxed">
                  {showAuthModal.type === 'shared_location'
                    ? 'Provide target IP/computer name, shared path and access username to link folder.'
                    : 'Provide your cloud API credential fields below to authorize local file sync processes.'}
                </p>
              </div>

              {showAuthModal.type === 'shared_location' ? (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none font-mono">User / Domain Username</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. WORKGROUP\user_admin"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500 text-xs placeholder-slate-650"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none font-mono">IP Address / Computer Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 192.168.1.100 or DESKTOP-SYNC"
                      value={ipOrComputerName}
                      onChange={(e) => setIpOrComputerName(e.target.value)}
                      className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500 text-xs font-mono placeholder-slate-650"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none font-mono">Shared folder name / network path</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. ProjectSharedBackup"
                      value={sharedFolderName}
                      onChange={(e) => setSharedFolderName(e.target.value)}
                      className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500 text-xs font-mono placeholder-slate-650"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none font-mono">User Account Email</label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. developer@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500 text-xs placeholder-slate-650"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none font-mono">API Client ID / ID Key</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. gdrive_client_id_key"
                      value={clientId}
                      onChange={(e) => setClientId(e.target.value)}
                      className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500 text-xs font-mono placeholder-slate-650"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none font-mono">API Client Secret</label>
                    <input
                      type="password"
                      required
                      placeholder="••••••••••••••••"
                      value={clientSecret}
                      onChange={(e) => setClientSecret(e.target.value)}
                      className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500 text-xs font-mono placeholder-slate-650"
                    />
                  </div>
                </>
              )}

              {error && (
                <div className="p-3 bg-red-500/10 text-red-400 border border-red-500/20 rounded-lg text-xs leading-relaxed font-semibold">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAuthModal(null)}
                  className="h-10 px-4 hover:bg-white/5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition-all cursor-pointer font-sans"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="h-10 px-5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-slate-800 disabled:text-slate-550"
                >
                  {loading ? (
                    <span className="h-3 w-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  ) : (
                    'Verify Credentials'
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
