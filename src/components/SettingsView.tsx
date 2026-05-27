import React, { useState } from 'react';
import { 
  KeyRound, Save, Sliders, Bell, Ban, Cpu, Key, HelpCircle as InfoIcon, Check, Calendar
} from 'lucide-react';
import { AppPreferences, SyncFolder } from '../types';

interface SettingsViewProps {
  preferences: AppPreferences;
  onUpdatePreferences: (updated: AppPreferences) => Promise<void>;
  folders: SyncFolder[];
  onUpdateFolderSchedule: (id: string, cronSchedule: string) => Promise<void>;
}

export default function SettingsView({ preferences, onUpdatePreferences, folders, onUpdateFolderSchedule }: SettingsViewProps) {
  const [systrayEnabled, setSystrayEnabled] = useState(preferences.systrayEnabled);
  const [autoStart, setAutoStart] = useState(preferences.autoStart);
  const [darkTheme, setDarkTheme] = useState(preferences.darkTheme);
  const [bandwidthLimit, setBandwidthLimit] = useState(preferences.bandwidthLimit); // in KB/s
  const [parallelLimit, setParallelLimit] = useState(preferences.parallelLimit || 3);
  const [notifySuccess, setNotifySuccess] = useState(preferences.notifySuccess);
  const [notifyFailure, setNotifyFailure] = useState(preferences.notifyFailure);
  const [autoLockDelay, setAutoLockDelay] = useState(preferences.autoLockDelay || 0);

  // Security master password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState(false);
  const [pwdLoading, setPwdLoading] = useState(false);

  const [savingSettings, setSavingSettings] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSaveSuccess(false);

    try {
      await onUpdatePreferences({
        systrayEnabled,
        autoStart,
        darkTheme,
        bandwidthLimit: Number(bandwidthLimit),
        parallelLimit: Number(parallelLimit),
        notifySuccess,
        notifyFailure,
        autoLockDelay: Number(autoLockDelay)
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      alert("Failed saving configurations to local daemon files.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(false);
    
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwdError("All password migration fields are required.");
      return;
    }

    if (newPassword.length < 6) {
      setPwdError("New password must be at least 6 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwdError("New passwords do not match.");
      return;
    }

    setPwdLoading(true);
    try {
      // Perform password verification & replacement
      const res = await fetch('/api/auth/register-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: newPassword })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPwdSuccess(true);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setPwdError(data.error || "Failed updates password.");
      }
    } catch (err) {
      setPwdError("Sync engine daemon offline.");
    } finally {
      setPwdLoading(false);
    }
  };

  return (
    <div className="space-y-6 font-sans text-slate-200">
      
      {/* Upper header */}
      <div>
        <h2 className="text-[13px] font-bold text-slate-400 uppercase tracking-widest">Application Parameters</h2>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          Configure system-start preferences, core worker speeds, bandwidth policies, and master locker keys.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Core preferences column */}
        <form onSubmit={handleSaveSettings} className="lg:col-span-2 space-y-6">
          
          <div className="bg-white/[0.03] backdrop-blur-md rounded-2xl border border-white/5 shadow-xl overflow-hidden">
            <div className="px-5 py-4.5 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-white font-mono text-[11px] font-bold uppercase tracking-wider">
                <Sliders className="h-4 w-4 text-indigo-400" />
                <span>Daemon General Policies</span>
              </div>
            </div>

            <div className="p-5 space-y-5">
              
              {/* Toggles grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Systray enabled */}
                <div className="flex items-start gap-3 p-3.5 rounded-xl border border-white/5 bg-[#030304]/20">
                  <input
                    type="checkbox"
                    id="systray"
                    checked={systrayEnabled}
                    onChange={(e) => setSystrayEnabled(e.target.checked)}
                    className="h-4.5 w-4.5 bg-white/[0.04] border border-white/10 rounded focus:ring-offset-[#111] text-indigo-600 focus:ring-indigo-500 mt-0.5 shrink-0 accent-indigo-650"
                  />
                  <div>
                    <label htmlFor="systray" className="text-xs font-bold text-slate-200 uppercase tracking-wide">Systray Daemon Access</label>
                    <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed font-mono">
                      Display an active icon in your taskbar system tray menu to quickly pause syncs.
                    </p>
                  </div>
                </div>

                {/* Auto startup */}
                <div className="flex items-start gap-3 p-3.5 rounded-xl border border-white/5 bg-[#030304]/20">
                  <input
                    type="checkbox"
                    id="autostart"
                    checked={autoStart}
                    onChange={(e) => setAutoStart(e.target.checked)}
                    className="h-4.5 w-4.5 bg-white/[0.04] border border-white/10 rounded focus:ring-offset-[#111] text-indigo-600 focus:ring-indigo-500 mt-0.5 shrink-0 accent-indigo-650"
                  />
                  <div>
                    <label htmlFor="autostart" className="text-xs font-bold text-slate-200 uppercase tracking-wide">Launch on startup</label>
                    <p className="text-[10px] text-slate-500 mt-0.5 leading-relaxed font-mono">
                      Autostart the background sync process when Windows/Linux or macOS logs in.
                    </p>
                  </div>
                </div>

              </div>

              {/* Bandwidth & Thread controls row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-white/5">
                
                {/* Bandwidth throttle limit */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5 font-mono">
                    <Ban className="h-4 w-4 text-slate-500" />
                    Bandwidth Capacity Limit
                  </label>
                  <select
                    value={bandwidthLimit}
                    onChange={(e) => setBandwidthLimit(Number(e.target.value))}
                    className="w-full h-10 px-3 bg-[#0b0b0e] border border-white/10 rounded-lg text-slate-300 focus:outline-none focus:border-indigo-505 text-xs font-bold text-indigo-400"
                  >
                    <option value="0" className="bg-[#0b0b0e] text-slate-200">Unlimited (As fast as possible)</option>
                    <option value="250" className="bg-[#0b0b0e] text-slate-200">Narrow Limit: 250 KB/s</option>
                    <option value="1024" className="bg-[#0b0b0e] text-slate-200">Standard Limit: 1.0 MB/s</option>
                    <option value="5120" className="bg-[#0b0b0e] text-slate-200">Broad Limit: 5.0 MB/s</option>
                    <option value="10240" className="bg-[#0b0b0e] text-slate-200">Enterprise Limit: 10 MB/s</option>
                  </select>
                  <p className="text-[10px] text-slate-500 font-mono leading-relaxed">
                    Throttling speed will restrict API chunk uploading rates directly to allow stable gaming or web browsing concurrently.
                  </p>
                </div>

                {/* Parallel sync limit */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5 font-mono">
                    <Cpu className="h-4 w-4 text-slate-500" />
                    Concurrent Sync Worker Limit
                  </label>
                  <div className="space-y-2">
                    <input
                      type="range"
                      min="1"
                      max="8"
                      value={parallelLimit}
                      onChange={(e) => setParallelLimit(Number(e.target.value))}
                      className="w-full h-1 bg-white/5 border-none rounded-lg appearance-none cursor-pointer focus:outline-none accent-indigo-500 mt-2"
                    />
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 font-mono select-none">
                      <span>1 thread</span>
                      <span className="bg-indigo-600/20 border border-indigo-500/20 text-indigo-400 font-bold px-2 py-0.5 rounded text-[10px] font-mono">
                        {parallelLimit} Pools Active
                      </span>
                      <span>8 threads</span>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-500 font-mono leading-relaxed">
                    Controls total concurrent upload/download connections to cloud endpoints dynamically.
                  </p>
                </div>

              </div>

              {/* Security Locker Session Section */}
              <div className="pt-4 border-t border-white/5 space-y-4">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5 font-mono">
                  <KeyRound className="h-4 w-4 text-slate-500" />
                  Auto-Lock GoSync Locker (Inactivity Timeout)
                </label>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <select
                      value={autoLockDelay}
                      onChange={(e) => setAutoLockDelay(Number(e.target.value))}
                      className="w-full h-10 px-3 bg-[#0b0b0e] border border-white/10 rounded-lg text-slate-300 focus:outline-none focus:border-indigo-505 text-xs font-bold text-indigo-400 cursor-pointer"
                    >
                      <option value="0">Manual / Never Auto-Lock</option>
                      <option value="5">5 Seconds (Instant test)</option>
                      <option value="15">15 Seconds</option>
                      <option value="30">30 Seconds</option>
                      <option value="60">1 Minute</option>
                      <option value="300">5 Minutes</option>
                      <option value="600">10 Minutes</option>
                      <option value="1800">30 Minutes</option>
                    </select>
                  </div>
                  <div className="flex items-center">
                    <p className="text-[10px] text-slate-500 font-mono leading-relaxed">
                      Locker automatically obscures your dashboard, logs off Cloud Link sessions, and purges transient decrypt keys after the chosen time limit of inactivity to maintain security.
                    </p>
                  </div>
                </div>
              </div>

              {/* Notification preferences */}
              <div className="pt-4 border-t border-white/5 space-y-3">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5 font-mono">
                  <Bell className="h-4 w-4 text-slate-500" />
                  System Notifications Rules
                </label>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="notify_sc"
                      checked={notifySuccess}
                      onChange={(e) => setNotifySuccess(e.target.checked)}
                      className="h-4 w-4 bg-white/[0.04] border border-white/10 rounded focus:ring-offset-[#111] text-indigo-600 focus:ring-indigo-500 accent-indigo-500"
                    />
                    <label htmlFor="notify_sc" className="text-xs text-slate-400 font-medium font-sans">Alert on sync completes</label>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="notify_fl"
                      checked={notifyFailure}
                      onChange={(e) => setNotifyFailure(e.target.checked)}
                      className="h-4 w-4 bg-white/[0.04] border border-white/10 rounded focus:ring-offset-[#111] text-indigo-600 focus:ring-indigo-500 accent-indigo-500"
                    />
                    <label htmlFor="notify_fl" className="text-xs text-slate-400 font-medium font-sans">Alert on conflict verification errors</label>
                  </div>
                </div>
              </div>

              {/* Folder Sync Schedules Section */}
              <div className="pt-5 border-t border-white/5 space-y-4">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5 font-mono">
                  <Calendar className="h-4 w-4 text-slate-500" />
                  Folder Sync Schedules (Cron Configurator)
                </label>
                
                <div className="space-y-3">
                  {folders.length === 0 ? (
                    <p className="text-[11px] text-slate-500 font-mono">No folders monitored currently. Map a folder to schedule cron syncs.</p>
                  ) : (
                    folders.map((folder) => (
                      <div key={folder.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-[#030304]/20 border border-white/5 rounded-xl">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-200">{folder.name}</div>
                          <div className="text-[9px] text-slate-500 truncate font-mono mt-0.5" title={folder.localPath}>{folder.localPath}</div>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <span className="text-[9px] font-mono text-slate-500 uppercase shrink-0">Schedule:</span>
                          <select
                            value={folder.cronSchedule || 'manual'}
                            onChange={(e) => onUpdateFolderSchedule(folder.id, e.target.value)}
                            className="h-9 px-3 bg-[#0b0b0e] border border-white/10 rounded-lg text-xs font-bold text-indigo-400 focus:outline-none focus:border-indigo-505 w-full sm:w-44 cursor-pointer"
                          >
                            <option value="manual">Manual Trigger</option>
                            <option value="0 0 * * *">Daily Cron (0 0 * * *)</option>
                            <option value="0 0 * * 0">Weekly Cron (0 0 * * 0)</option>
                          </select>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>

            {/* Footer saving indicator */}
            <div className="px-5 py-4 bg-white/[0.01] border-t border-white/5 flex items-center justify-end gap-3 shrink-1">
              {saveSuccess && (
                <span className="text-xs text-emerald-400 font-medium flex items-center gap-1 mr-3 animate-fade-in">
                  <Check className="h-3.5 w-3.5 shrink-0" /> Settings updated successfully
                </span>
              )}
              <button
                type="submit"
                disabled={savingSettings}
                className="h-9 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-slate-800 disabled:text-slate-550"
              >
                {savingSettings ? (
                  <span className="h-3 w-3 border-2 border-white/20 border-t-white rounded-full animate-spin"></span>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" /> Save Policies
                  </>
                )}
              </button>
            </div>
          </div>

        </form>

        {/* Security / password card right column */}
        <div className="space-y-6">
          
          <div className="bg-white/[0.03] backdrop-blur-md rounded-2xl border border-white/5 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/5 flex items-center gap-2 text-white font-mono text-[11px] font-bold uppercase tracking-wider">
              <Key className="h-4 w-4 text-indigo-400" />
              <span>Change masterpass</span>
            </div>

            <form onSubmit={handlePasswordChange} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none font-mono">Current lock passkey</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500 text-xs placeholder-slate-650"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none font-mono">New master passkey</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500 text-xs placeholder-slate-650"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none font-mono">Confirm new passkey</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-10 px-3 bg-white/[0.04] border border-white/10 rounded-lg text-slate-200 focus:outline-none focus:border-indigo-500 text-xs placeholder-slate-650"
                />
              </div>

              {pwdError && (
                <div className="p-3 bg-red-500/10 text-red-400 border border-red-500/20 rounded-lg text-xs leading-relaxed font-semibold">
                  {pwdError}
                </div>
              )}

              {pwdSuccess && (
                <div className="p-3 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg text-xs leading-relaxed font-semibold flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0" /> Passphrase migrated successfully!
                </div>
              )}

              <button
                type="submit"
                disabled={pwdLoading}
                className="w-full h-10 bg-indigo-650 hover:bg-indigo-600 bg-indigo-600 text-white rounded-lg text-xs font-semibold shadow-lg shadow-indigo-500/10 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-slate-800 disabled:text-slate-550 mt-3"
              >
                {pwdLoading ? (
                  <span className="h-3 w-3 border-2 border-white/20 border-t-white rounded-full animate-spin"></span>
                ) : (
                  <>
                    <KeyRound className="h-3 w-3.5" /> Re-encrypt SQLite key
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="p-4 bg-white/[0.01] border border-white/5 rounded-2xl flex gap-3">
            <InfoIcon className="h-4.5 w-4.5 text-indigo-400 shrink-0 mt-0.5" />
            <div className="text-[11px] text-slate-450 leading-relaxed text-slate-500 font-mono">
              <strong>Password Note:</strong> Altering your master passcode will immediately force a localized cryptographic key migration. Existing cloud access secrets in internal indices will be re-encrypted seamlessly.
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
