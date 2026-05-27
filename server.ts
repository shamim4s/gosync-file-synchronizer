import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { 
  SyncFolder, 
  CloudProvider, 
  SyncLog, 
  QueueItem, 
  AppPreferences, 
  SecurityState, 
  SyncStats,
  CloudProviderType,
  SyncConflict
} from "./src/types";

const app = express();
const PORT = 3000;

app.use(express.json());

// Inactivity tracking for automatic locking on the backend
let lastRequestTime = Date.now();

app.use((req, res, next) => {
  // Skip auth checks on check status / unlock endpoints to prevent blocking login
  const isAuthRoute = req.path === "/api/status" || req.path.startsWith("/api/auth/") || req.path.startsWith("/@vite");
  
  if (state.unlocked && state.preferences?.autoLockDelay && state.preferences.autoLockDelay > 0) {
    const elapsedSeconds = (Date.now() - lastRequestTime) / 1000;
    if (elapsedSeconds > state.preferences.autoLockDelay) {
      state.unlocked = false;
      addLog(`GoSync session auto-locked: Exceeded ${state.preferences.autoLockDelay}s inactivity limit.`, "warn");
    }
  }

  // Don't count auth/status endpoints as activity updates if currently locked
  if (state.unlocked && !isAuthRoute) {
    lastRequestTime = Date.now();
  }
  next();
});

// Path for simulated SQLite JSON store
const STATE_FILE = path.join(process.cwd(), "gosync_state.json");

// Define state interface
interface ServerState {
  masterPasswordHash: string | null;
  encryptionSalt: string;
  unlocked: boolean;
  providers: CloudProvider[];
  folders: SyncFolder[];
  logs: SyncLog[];
  preferences: AppPreferences;
  conflicts: SyncConflict[];
}

// Default providers
const DEFAULT_PROVIDERS: CloudProvider[] = [
  { id: "prov_gdrive", name: "Google Drive Enterprise", type: "gdrive", email: null, connected: false, quotaTotal: 15 * 1024 * 1024 * 1024, quotaUsed: 4.8 * 1024 * 1024 * 1024, connectedAt: null },
  { id: "prov_onedrive", name: "Microsoft OneDrive Pro", type: "onedrive", email: null, connected: false, quotaTotal: 1024 * 1024 * 1024 * 1024, quotaUsed: 120 * 1024 * 1024 * 1024, connectedAt: null },
  { id: "prov_dropbox", name: "Dropbox Personal Store", type: "dropbox", email: null, connected: false, quotaTotal: 2 * 1024 * 1024 * 1024, quotaUsed: 110 * 1024 * 1024, connectedAt: null },
  { id: "prov_shared", name: "Shared Folder Network Machine", type: "shared_location", email: null, connected: false, quotaTotal: 2 * 1024 * 1024 * 1024 * 1024, quotaUsed: 450 * 1024 * 1024 * 1024, connectedAt: null }
];

// Default state helper
function getInitialState(): ServerState {
  return {
    masterPasswordHash: null,
    encryptionSalt: crypto.randomBytes(16).toString("hex"),
    unlocked: false,
    providers: DEFAULT_PROVIDERS,
    folders: [],
    logs: [
      {
        id: "log_init",
        timestamp: new Date().toISOString(),
        level: "info",
        message: "GoSync Core Sync Daemon initialized. Ready to load local sqlite file_index tables.",
        providerType: undefined
      }
    ],
    preferences: {
      systrayEnabled: true,
      autoStart: true,
      darkTheme: false,
      bandwidthLimit: 0, // Unrestricted
      parallelLimit: 3,
      notifySuccess: true,
      notifyFailure: true,
      autoLockDelay: 0
    },
    conflicts: [
      {
        id: "conflict_annual_budget",
        folderId: "folder_finance_temp",
        folderName: "Financial Accounts",
        fileName: "annual_budget_2026.xlsx",
        localPath: "/Users/user/Documents/Finance/annual_budget_2026.xlsx",
        remotePath: "gdrive://Finance/annual_budget_2026.xlsx",
        localSize: 1468006,
        localTime: "2026-05-22T10:15:30Z",
        remoteSize: 1572864,
        remoteTime: "2026-05-22T19:12:00Z",
        checksumLocal: "8a2d1f9bc489e810a9c4b7ad5e921e11",
        checksumRemote: "9c4b7ad5e921e118a2d1f9bc489e810a",
        status: 'pending'
      },
      {
        id: "conflict_main_go",
        folderId: "folder_development",
        folderName: "Source Development",
        fileName: "main.go",
        localPath: "/Users/user/Development/GoSync/main.go",
        remotePath: "dropbox://GoSync/main.go",
        localSize: 4520,
        localTime: "2026-05-22T18:44:11Z",
        remoteSize: 4518,
        remoteTime: "2026-05-21T12:00:22Z",
        checksumLocal: "fb80deea120aa44ee8109bc489ac35fe",
        checksumRemote: "ea120aafb80da44ee8109bc489ac35fe",
        status: 'pending'
      }
    ]
  };
}

// Load state from file or write default
let state: ServerState = getInitialState();

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const data = fs.readFileSync(STATE_FILE, "utf-8");
      const saved = JSON.parse(data);
      // Keep runtime unlock separate
      state = {
        ...getInitialState(),
        ...saved,
        unlocked: false // Always launch locked for safety
      };
      // Backwards-compatibility check for newly-added default providers
      const defaults = getInitialState().providers;
      defaults.forEach(def => {
        const hasProv = state.providers.some(p => p.id === def.id);
        if (!hasProv) {
          state.providers.push(def);
        }
      });
    } else {
      saveState();
    }
  } catch (err) {
    console.error("Error reading persistence DB state:", err);
  }
}

function saveState() {
  try {
    // Save state without the transient unlocked boolean for security
    const { unlocked, ...persistentData } = state;
    fs.writeFileSync(STATE_FILE, JSON.stringify(persistentData, null, 2), "utf-8");
  } catch (err) {
    console.error("Error writing persistence state:", err);
  }
}

// Setup state
loadState();

// Active queues map in memory
let liveQueue: QueueItem[] = [];
let syncStats: SyncStats = {
  totalFiles: 0,
  syncedFiles: 0,
  failedFiles: 0,
  totalSize: 0,
  transferSpeed: 0,
  syncProgress: 0,
  engineState: "idle"
};

// Cryptography Helpers for simulation
function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, 1000, 64, "sha256").toString("hex");
}

function encryptAES(plaintext: string, secret: string) {
  const cipher = crypto.createCipheriv("aes-256-gcm", crypto.scryptSync(secret, "salt", 32), Buffer.alloc(16, 0));
  let encrypted = cipher.update(plaintext, "utf8", "hex");
  encrypted += cipher.final("hex");
  return { ciphertext: encrypted, tag: cipher.getAuthTag().toString("hex") };
}

// Helper to push detailed sync logs
function addLog(msg: string, level: 'info' | 'warn' | 'error' | 'debug' = 'info', folderName?: string, fileName?: string, provider?: CloudProviderType) {
  const log: SyncLog = {
    id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    timestamp: new Date().toISOString(),
    level,
    message: msg,
    folderName,
    fileName,
    providerType: provider
  };
  state.logs.unshift(log);
  if (state.logs.length > 500) {
    state.logs = state.logs.slice(0, 500);
  }
}

// SIMULATOR DAEMON
// Runs every 1 second to update sync progress, speed, queues, and process backup and files matches
setInterval(() => {
  if (liveQueue.length === 0) {
    if (syncStats.engineState !== "idle" && syncStats.engineState !== "paused") {
      syncStats.engineState = "idle";
      syncStats.transferSpeed = 0;
      syncStats.syncProgress = 100;
    }
    return;
  }

  if (syncStats.engineState === "paused") {
    // Keep speed of running tasks at 0, do not progress
    liveQueue.forEach(item => {
      if (item.status === "running") {
        item.speed = 0;
      }
    });
    syncStats.transferSpeed = 0;
    return;
  }

  syncStats.engineState = "syncing";
  
  // Throttle limit calculations (KB/s)
  const limitValue = state.preferences.bandwidthLimit; // KB/s
  const maxByteRate = limitValue > 0 ? limitValue * 1024 : 1.2 * 1024 * 1024 + Math.random() * 800 * 1024; // Random 1.2MB/s to 2MB/s default
  
  // Calculate average speeds across active parallel workers
  const running = liveQueue.filter(item => item.status === "running");
  const queued = liveQueue.filter(item => item.status === "queued");

  // Activate queued items based on standard Wails parallelLimit setting
  const maxParallel = state.preferences.parallelLimit || 3;
  if (running.length < maxParallel && queued.length > 0) {
    const activateCount = maxParallel - running.length;
    for (let i = 0; i < Math.min(activateCount, queued.length); i++) {
       queued[i].status = "running";
    }
  }

  // Update speed & progress of running transfers
  let totalSpeedThisSecond = 0;
  
  liveQueue.forEach(item => {
    if (item.status === "running") {
      // Calculate dynamic progress jump
      const chunkUploadSpeed = Math.floor(maxByteRate / Math.max(running.length, 1));
      const kbIncrement = chunkUploadSpeed / 1024; // Transfer progress
      const percentIncr = (chunkUploadSpeed / item.size) * 100;
      
      item.progress = Math.min(100, parseFloat((item.progress + percentIncr).toFixed(1)));
      item.speed = Math.floor(chunkUploadSpeed * (0.9 + Math.random() * 0.2)); // fluctuate speed 10%
      totalSpeedThisSecond += item.speed;

      if (item.progress >= 100) {
        item.status = "completed";
        item.speed = 0;
        syncStats.syncedFiles += 1;
        
        // Log transaction successes
        const actionText = item.action === "upload" ? "Uploaded file" : item.action === "download" ? "Downloaded file" : "Created backup snapshot for";
        const targetProv = item.providerId || state.folders.find(f => f.id === item.folderId)?.providerId;
        const providerObj = state.providers.find(p => p.id === targetProv);
        
        addLog(
          `${actionText} ${item.fileName} successfully (${(item.size/1024).toFixed(1)} KB)`,
          "info",
          item.folderName,
          item.fileName,
          providerObj?.type
        );

        // Update Folder last sync time
        const fld = state.folders.find(f => f.id === item.folderId);
        if (fld) {
          fld.lastSyncTime = new Date().toISOString();
          fld.status = "idle";
          saveState();
        }
      }
    }
  });

  // Purge finished elements after 3 seconds, aggregate progress
  const completedOrFailed = liveQueue.filter(item => item.status === "completed" || item.status === "failed");
  if (completedOrFailed.length === liveQueue.length) {
    // Clear queue when completely finished
    liveQueue = [];
    syncStats.transferSpeed = 0;
    syncStats.syncProgress = 100;
    syncStats.engineState = "idle";
  } else {
    // Retain average transfer speeds
    syncStats.transferSpeed = Math.floor(totalSpeedThisSecond);
    const sumProgress = liveQueue.reduce((acc, obj) => acc + obj.progress, 0);
    syncStats.syncProgress = Math.floor(sumProgress / liveQueue.length);
  }

}, 1000);

// --- REST ENDPOINTS ---

// Check registration status and server unlock State
app.get("/api/status", (req, res) => {
  res.json({
    masterPasswordSet: state.masterPasswordHash !== null,
    unlocked: state.unlocked,
    autoLockMinutes: 10,
    rememberSession: true,
    autoLockDelay: state.preferences?.autoLockDelay || 0
  });
});

// Register Password
app.post("/api/auth/register-password", (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters long." });
    }

    state.masterPasswordHash = hashPassword(password, state.encryptionSalt);
    state.unlocked = true;
    lastRequestTime = Date.now();
    saveState();
    
    addLog("Master security password initialized. Local configurations database partition created.", "info");
    res.json({ success: true, unlocked: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Verify Unlock Password
app.post("/api/auth/verify-password", (req, res) => {
  try {
    const { password } = req.body;
    if (!state.masterPasswordHash) {
      return res.status(400).json({ error: "Master password not configured. Set master credentials first." });
    }

    const calculated = hashPassword(password, state.encryptionSalt);
    if (calculated !== state.masterPasswordHash) {
      addLog("Failed credentials unlock attempt detected in application dashboard.", "warn");
      return res.status(401).json({ error: "Incorrect master password." });
    }

    state.unlocked = true;
    lastRequestTime = Date.now();
    addLog("Application successfully unlocked. Cloud endpoints keys decrypted securely in memory.", "info");
    res.json({ success: true, unlocked: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Lock Session
app.post("/api/auth/lock", (req, res) => {
  state.unlocked = false;
  addLog("Session locked. Client keys purged from memory.", "info");
  res.json({ success: true, unlocked: false });
});

// Get Cloud Providers configurations
app.get("/api/providers", (req, res) => {
  res.json(state.providers);
});

// Connect Cloud Providers with Keys and Credentials simulation
app.post("/api/providers/connect", (req, res) => {
  if (!state.unlocked) {
    return res.status(401).json({ error: "Unauthorised: session is locked" });
  }

  const { providerId, email, clientId, clientSecret, ipOrComputerName, sharedFolderName } = req.body;
  const prov = state.providers.find(p => p.id === providerId);
  if (!prov) {
    return res.status(404).json({ error: "Provider not found" });
  }

  // Simulate storing tokens safely in AES-256
  prov.connected = true;
  prov.email = email || `${prov.type}_user@cloudsync.org`;
  prov.connectedAt = new Date().toISOString();

  if (ipOrComputerName) {
    prov.ipOrComputerName = ipOrComputerName;
  }
  if (sharedFolderName) {
    prov.sharedFolderName = sharedFolderName;
  }
  saveState();

  if (prov.type === "shared_location") {
    addLog(`Linked network connection to Shared Location: smb://${ipOrComputerName || 'localhost'}/${sharedFolderName || 'Shared'} (${prov.email}).`, "info", undefined, undefined, prov.type);
  } else {
    addLog(`Connected securely to ${prov.name} (${prov.email}). Token indices stored locally in SQLite metadata table.`, "info", undefined, undefined, prov.type);
  }
  res.json(state.providers);
});

// Disconnect provider
app.post("/api/providers/disconnect", (req, res) => {
  if (!state.unlocked) {
    return res.status(401).json({ error: "Session locked" });
  }

  const { providerId } = req.body;
  const prov = state.providers.find(p => p.id === providerId);
  if (!prov) {
    return res.status(404).json({ error: "Provider not found" });
  }

  prov.connected = false;
  prov.email = null;
  prov.connectedAt = null;
  saveState();

  addLog(`Disconnected provider ${prov.name}. Cleared credential tokens from database.`, "info", undefined, undefined, prov.type);
  res.json(state.providers);
});

// Get Synced Folders configurations
app.get("/api/folders", (req, res) => {
  res.json(state.folders);
});

// Create Folder Pair
app.post("/api/folders/add", (req, res) => {
  if (!state.unlocked) {
    return res.status(401).json({ error: "Session locked" });
  }

  const { name, localPath, remotePath, providerId, providerIds, direction, rules, cronSchedule } = req.body;
  
  // Support both single providerId and array of providerIds
  const finalProviderIds = providerIds || (providerId ? [providerId] : []);
  const finalProviderId = providerId || (finalProviderIds.length > 0 ? finalProviderIds[0] : "");

  if (!name || !localPath || !remotePath || finalProviderIds.length === 0) {
    return res.status(400).json({ error: "All folder pair configuration parameters are required, including at least one selected storage destination." });
  }

  const newFolder: SyncFolder = {
    id: `folder_${Date.now()}`,
    name,
    localPath,
    remotePath,
    providerId: finalProviderId,
    providerIds: finalProviderIds,
    direction: direction || "bidirectional",
    enabled: true,
    lastSyncTime: null,
    status: 'idle',
    rules: {
      ignorePatterns: rules?.ignorePatterns || ["node_modules", ".git", "*.log", "tmp"],
      backupEnabled: rules?.backupEnabled || false,
      backupPath: rules?.backupPath || "",
      versioning: rules?.versioning || true,
      retentionDays: rules?.retentionDays || 30
    },
    cronSchedule: cronSchedule || "manual"
  };

  state.folders.push(newFolder);
  saveState();

  addLog(`Configured watched folder pair: ${name} (Path: ${localPath}) synced to ${finalProviderIds.length} storage targets`, "info");
  res.json(state.folders);
});

// Delete Sync Folder Configuration
app.delete("/api/folders/:id", (req, res) => {
  if (!state.unlocked) {
    return res.status(401).json({ error: "Session is locked" });
  }

  const { id } = req.params;
  const index = state.folders.findIndex(f => f.id === id);
  if (index === -1) {
    return res.status(404).json({ error: "Folder config not found." });
  }

  const fldName = state.folders[index].name;
  state.folders.splice(index, 1);
  saveState();

  addLog(`Deleted watched folder pair: ${fldName}`, "info");
  res.json(state.folders);
});

// Toggle folder state
app.post("/api/folders/:id/toggle", (req, res) => {
  if (!state.unlocked) {
    return res.status(401).json({ error: "Session locked" });
  }

  const { id } = req.params;
  const fld = state.folders.find(f => f.id === id);
  if (!fld) {
    return res.status(404).json({ error: "Folder not found." });
  }

  fld.enabled = !fld.enabled;
  saveState();

  addLog(`Folder sync for ${fld.name} ${fld.enabled ? "enabled" : "disabled"}.`, "info");
  res.json(state.folders);
});

// Trigger synchronization manual scan
app.post("/api/sync/trigger", (req, res) => {
  if (!state.unlocked) {
    return res.status(401).json({ error: "Session locked" });
  }

  const { folderId } = req.body;
  
  // Find which folders to sync
  const targetFolders = folderId 
    ? state.folders.filter(f => f.id === folderId && f.enabled)
    : state.folders.filter(f => f.enabled);

  if (targetFolders.length === 0) {
    return res.status(400).json({ error: "No active synchronization folders available to trigger." });
  }

  // Triggering syncing state
  targetFolders.forEach(f => {
    f.status = "scanning";
  });

  // Simple files pool to sync depending on target configuration
  const simulatedFiles = [
    { name: "revenue_analysis_2026.xlsx", size: 1.4 * 1024 * 1024 },
    { name: "marketing_blueprint.pdf", size: 5.8 * 1024 * 1024 },
    { name: "icon_launcher_vector.svg", size: 34 * 1024 },
    { name: "notes_on_cloudsync.txt", size: 4.2 * 1024 },
    { name: "db_dump_sqlite.sql", size: 12.5 * 1024 * 1024 }
  ];

  addLog(`Initiating directory checksum scans for ${targetFolders.length} folders...`, "info");

  setTimeout(() => {
    // Populate queue based on folder configurations
    targetFolders.forEach(f => {
      f.status = "syncing";
      const targetProviderIds = f.providerIds && f.providerIds.length > 0 ? f.providerIds : [f.providerId];
      
      // Select 1 to 3 random files to transfer
      const count = Math.floor(Math.random() * 3) + 1;
      const selectedFiles = [...simulatedFiles].sort(() => 0.5 - Math.random()).slice(0, count);

      selectedFiles.forEach((file, idx) => {
        const itemDirection = f.direction === "download" ? "cloud_to_local" : "local_to_cloud";
        const itemAction = f.direction === "download" ? "download" : "upload";
        
        targetProviderIds.forEach((pId, pIdx) => {
          const matchedProv = state.providers.find(p => p.id === pId);
          const provNameAbbr = matchedProv ? matchedProv.name : 'Target';
          liveQueue.push({
            id: `item_${Date.now()}_${idx}_p_${pIdx}_${Math.random().toString(36).substr(2, 4)}`,
            folderId: f.id,
            folderName: `${f.name} (to ${provNameAbbr})`,
            fileName: file.name,
            size: file.size,
            progress: 0,
            speed: 0,
            status: "queued",
            action: itemAction,
            direction: itemDirection,
            providerId: pId
          });
        });

        // Add additional local backup job if backup is enabled!
        if (f.rules.backupEnabled && f.rules.backupPath) {
          liveQueue.push({
            id: `item_${Date.now()}_${idx}_b_backup`,
            folderId: f.id,
            folderName: f.name,
            fileName: file.name,
            size: file.size,
            progress: 0,
            speed: 0,
            status: "queued",
            action: "backup",
            direction: "local_to_backup"
          });
        }
      });
    });

    syncStats.totalFiles = liveQueue.length;
    syncStats.syncedFiles = 0;
    syncStats.failedFiles = 0;
    syncStats.totalSize = liveQueue.reduce((acc, item) => acc + item.size, 0);
    syncStats.syncProgress = 0;
    syncStats.engineState = "syncing";

    // Randomly insert a mock checksum failed file (conflict) with 50% probability
    if (Math.random() < 0.50) {
      const fFolder = targetFolders[Math.floor(Math.random() * targetFolders.length)];
      if (fFolder) {
        const randomId = `conflict_${Date.now()}`;
        const newConflict: SyncConflict = {
          id: randomId,
          folderId: fFolder.id,
          folderName: fFolder.name,
          fileName: `contract_final_${Math.floor(Math.random() * 90 + 10)}_v2.docx`,
          localPath: fFolder.localPath + `/contract_final_${Math.floor(Math.random() * 90 + 10)}_v2.docx`,
          remotePath: `cloud://` + fFolder.name + `/contract_final_${Math.floor(Math.random() * 90 + 10)}_v2.docx`,
          localSize: Math.floor(Math.random() * 8000 + 1200),
          localTime: new Date(Date.now() - 3600000).toISOString(),
          remoteSize: Math.floor(Math.random() * 8000 + 1200),
          remoteTime: new Date().toISOString(),
          checksumLocal: crypto.randomBytes(16).toString("hex"),
          checksumRemote: crypto.randomBytes(16).toString("hex"),
          status: 'pending'
        };
        state.conflicts = state.conflicts || [];
        state.conflicts.unshift(newConflict);
        addLog(`Checksum validation failed on ${newConflict.fileName} during direct comparisons. File loaded to resolution console.`, "warn", newConflict.folderName, newConflict.fileName);
      }
    }

    saveState();
  }, 800);

  res.json({ success: true, message: "Sync engine triggered." });
});

// Get Audit logs
app.get("/api/logs", (req, res) => {
  res.json(state.logs);
});

// Clear Audit logs
app.post("/api/logs/clear", (req, res) => {
  if (!state.unlocked) {
    return res.status(401).json({ error: "Session locked" });
  }
  state.logs = [];
  res.json(state.logs);
});

// Get Live running Queue and Stats
app.get("/api/queue", (req, res) => {
  res.json({
    queue: liveQueue,
    stats: syncStats
  });
});

// Pause Synchronization Engine
app.post("/api/sync/pause", (req, res) => {
  if (!state.unlocked) {
    return res.status(401).json({ error: "Session locked" });
  }

  syncStats.engineState = "paused";
  syncStats.transferSpeed = 0;
  
  // Set speeds of running tasks to 0
  liveQueue.forEach(item => {
    if (item.status === "running") {
      item.speed = 0;
    }
  });

  addLog("Synchronization engine paused manually by user. Active transfers set to standby.", "warn");
  res.json({ success: true, stats: syncStats });
});

// Resume Synchronization Engine
app.post("/api/sync/resume", (req, res) => {
  if (!state.unlocked) {
    return res.status(401).json({ error: "Session locked" });
  }

  if (liveQueue.length > 0) {
    syncStats.engineState = "syncing";
  } else {
    syncStats.engineState = "idle";
  }

  addLog("Synchronization engine resumed manually by user.", "info");
  res.json({ success: true, stats: syncStats });
});

// Get App settings
app.get("/api/settings", (req, res) => {
  res.json(state.preferences);
});

// Save App settings
app.post("/api/settings/update", (req, res) => {
  if (!state.unlocked) {
    return res.status(401).json({ error: "Session locked" });
  }

  state.preferences = {
    ...state.preferences,
    ...req.body
  };
  saveState();

  addLog("Daemon configuration settings saved and loaded.", "info");
  res.json(state.preferences);
});

// Get Conflicts
app.get("/api/conflicts", (req, res) => {
  res.json(state.conflicts || []);
});

// Resolve Conflict
app.post("/api/conflicts/:id/resolve", (req, res) => {
  if (!state.unlocked) {
    return res.status(401).json({ error: "Session locked" });
  }

  const { id } = req.params;
  const { choice } = req.body; // 'local' | 'remote'
  
  if (!choice || (choice !== 'local' && choice !== 'remote')) {
    return res.status(400).json({ error: "Invalid resolution choice. Must be 'local' or 'remote'." });
  }

  const conflict = state.conflicts.find(c => c.id === id);
  if (!conflict) {
    return res.status(404).json({ error: "Conflict not found." });
  }

  conflict.status = 'resolved';
  conflict.resolution = choice;
  conflict.resolvedAt = new Date().toISOString();
  saveState();

  addLog(
    `Resolved file checksum conflict on ${conflict.fileName}: Kept ${choice === 'local' ? 'Local' : 'Remote'} copy.`,
    "info",
    conflict.folderName,
    conflict.fileName
  );

  res.json({ success: true, conflicts: state.conflicts });
});

// Update Folder schedule
app.post("/api/folders/:id/schedule", (req, res) => {
  if (!state.unlocked) {
    return res.status(401).json({ error: "Session locked" });
  }

  const { id } = req.params;
  const { cronSchedule } = req.body;
  const fld = state.folders.find(f => f.id === id);
  if (!fld) {
    return res.status(404).json({ error: "Folder not found." });
  }

  fld.cronSchedule = cronSchedule || "manual";
  saveState();

  addLog(`Modified cron schedule for ${fld.name} to: ${fld.cronSchedule}`, "info");
  res.json({ success: true, folders: state.folders });
});

// --- VITE MIDDLEWARE ROUTING ---
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express Sync Daemon server running on http://127.0.0.1:${PORT}`);
    addLog("System Web-Bridge active. Live mock SQLite layer linked.", "info");
  });
}

startServer();
