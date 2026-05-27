import React, { useState, useEffect } from 'react';
import { Lock, Unlock, ShieldAlert, KeyRound, ArrowRight } from 'lucide-react';

interface LockScreenProps {
  onUnlockSuccess: () => void;
}

export default function LockScreen({ onUnlockSuccess }: LockScreenProps) {
  const [isConfigured, setIsConfigured] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    checkStatus();
  }, []);

  const checkStatus = async () => {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      setIsConfigured(data.masterPasswordSet);
    } catch (err) {
      setError("Daemon server disconnected. Reconnecting...");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setError(null);
    setLoading(true);

    try {
      if (!isConfigured) {
        // First-time registration
        if (password.length < 6) {
          setError("Password must be at least 6 characters.");
          setLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          setError("Passwords do not match.");
          setLoading(false);
          return;
        }

        const res = await fetch('/api/auth/register-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          onUnlockSuccess();
        } else {
          setError(data.error || "Failed registers.");
        }
      } else {
        // Classic Unlock
        const res = await fetch('/api/auth/verify-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          onUnlockSuccess();
        } else {
          setError(data.error || "Incorrect master password.");
        }
      }
    } catch (err) {
      setError("Failed connecting to the sync driver.");
    } finally {
      setLoading(false);
    }
  };

  if (isConfigured === null) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#050506] font-sans">
        <div className="text-xs font-mono text-indigo-400 animate-pulse uppercase tracking-widest">Initializing GoSync Security Core...</div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#050506] text-slate-200 font-sans p-6 relative overflow-hidden">
      {/* Atmosphere Background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[20%] left-[20%] w-[65%] h-[65%] bg-indigo-500/10 rounded-full blur-[140px]"></div>
        <div className="absolute bottom-[20%] right-[20%] w-[55%] h-[55%] bg-blue-600/5 rounded-full blur-[120px]"></div>
      </div>

      <div className="w-full max-w-md bg-[#0A0A0C]/85 backdrop-blur-lg rounded-2xl border border-white/10 shadow-2xl shadow-indigo-500/5 p-8 relative overflow-hidden z-10">
        {/* Decorative corner accent */}
        <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl -mr-6 -mt-6"></div>

        <div className="flex flex-col items-center mb-8">
          <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 mb-4">
            {isConfigured ? (
              <Lock className="h-6 w-6 text-white" />
            ) : (
              <KeyRound className="h-6 w-6 text-white" />
            )}
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white uppercase">
            {isConfigured ? 'GoSync Locker' : 'Initialize GoSync'}
          </h1>
          <p className="text-xs text-slate-400 mt-2 text-center max-w-[280px] leading-relaxed">
            {isConfigured 
              ? 'Enter your master passkey to decrypt provider secrets and resume sync watchers.' 
              : 'Create a security password to encrypt configuration files and stored OAuth keys.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-normal">Master Password</label>
            <input
              type="password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-10 px-3.5 bg-white/[0.04] border border-white/10 rounded-lg focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 placeholder-slate-600 text-white font-sans"
              autoFocus
            />
          </div>

          {!isConfigured && (
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-normal">Confirm Password</label>
              <input
                type="password"
                placeholder="••••••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-10 px-3.5 bg-white/[0.04] border border-white/10 rounded-lg focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 placeholder-slate-600 text-white font-sans"
              />
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-start gap-2.5 text-red-400">
              <ShieldAlert className="h-4 w-4 text-red-450 shrink-0 mt-0.5" />
              <div className="text-xs font-medium leading-relaxed">{error}</div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold shadow-lg shadow-indigo-600/20 hover:shadow-indigo-500/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none shrink-0 mt-6"
          >
            {loading ? (
              <span className="h-4 w-4 border-2 border-white/35 border-t-white rounded-full animate-spin"></span>
            ) : (
              <>
                {isConfigured ? 'Unlock Cockpit' : 'Configure Security Client'}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-8 pt-4 border-t border-white/5 flex items-center justify-between text-[10px] font-mono text-slate-500">
          <span>
            DEVELOPER: <a href="https://github.com/shamim4s" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300 transition-colors font-bold underline decoration-indigo-400/25">Shamim</a>
          </span>
          <span>AES-256GCM / SHA-256</span>
        </div>
      </div>
    </div>
  );
}
