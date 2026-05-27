export type SyncDirection = 'bidirectional' | 'upload' | 'download';

export type FolderSyncStatus = 'idle' | 'scanning' | 'syncing' | 'error';

export interface SyncRules {
  ignorePatterns: string[];
  backupEnabled: boolean;
  backupPath: string;
  versioning: boolean;
  retentionDays: number;
}

export interface SyncFolder {
  id: string;
  name: string;
  localPath: string;
  remotePath: string;
  providerId: string;
  providerIds?: string[]; // Multiple storage targets
  direction: SyncDirection;
  enabled: boolean;
  lastSyncTime: string | null;
  status: FolderSyncStatus;
  rules: SyncRules;
  cronSchedule?: string | null; // e.g. '0 0 * * *' for daily, '0 0 * * 0' for weekly, or 'manual'
}

export type CloudProviderType = 'gdrive' | 'onedrive' | 'dropbox' | 'shared_location';

export interface CloudProvider {
  id: string;
  name: string;
  type: CloudProviderType;
  email: string | null;
  connected: boolean;
  quotaTotal: number; // bytes
  quotaUsed: number;  // bytes
  connectedAt: string | null;
  ipOrComputerName?: string;
  sharedFolderName?: string;
}

export interface SyncLog {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  folderName?: string;
  fileName?: string;
  providerType?: CloudProviderType;
}

export interface QueueItem {
  id: string;
  folderId: string;
  folderName: string;
  fileName: string;
  size: number; // bytes
  progress: number; // percentage 0-100
  speed: number;    // bytes/sec
  status: 'queued' | 'running' | 'completed' | 'failed';
  action: 'upload' | 'download' | 'delete' | 'backup';
  direction: 'local_to_cloud' | 'cloud_to_local' | 'local_to_backup';
  providerId?: string; // Optional track of target provider
}

export interface AppPreferences {
  systrayEnabled: boolean;
  autoStart: boolean;
  darkTheme: boolean;
  bandwidthLimit: number; // in KB/s, 0 for unlimited
  parallelLimit: number;   // default 3
  notifySuccess: boolean;
  notifyFailure: boolean;
  autoLockDelay?: number;  // lock screen delay in seconds, 0 for manual
}

export interface SecurityState {
  masterPasswordSet: boolean;
  unlocked: boolean;
  autoLockMinutes: number; // 0 for disabled
  rememberSession: boolean;
}

export interface SyncStats {
  totalFiles: number;
  syncedFiles: number;
  failedFiles: number;
  totalSize: number;
  transferSpeed: number; // current speed
  syncProgress: number;  // overall queue progress percentage
  engineState: 'idle' | 'scanning' | 'syncing' | 'paused';
}

export interface SyncConflict {
  id: string;
  folderId: string;
  folderName: string;
  fileName: string;
  localPath: string;
  remotePath: string;
  localSize: number;
  localTime: string;
  remoteSize: number;
  remoteTime: string;
  checksumLocal: string;
  checksumRemote: string;
  status: 'pending' | 'resolved';
  resolution?: 'local' | 'remote';
  resolvedAt?: string;
}

