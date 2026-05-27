# GoSync File Synchronizer

GoSync is a secure, high-performance, cross-platform desktop file synchronization application powered by **Go**, **Wails v2 (React + Vite)**, **SQLite**, and **fsnotify**.

The application is engineered to provide real-time, resilient file replication to multiple cloud providers (**Google Drive**, **Microsoft OneDrive**, and **Dropbox**), paired with a local encrypted configurations vault utilizing **AES-256-GCM** and **bcrypt/Argon2** verification.

---

## 🎨 System Architecture & Repository Layout

GoSync's codebase is split into two primary segments: a robust desktop **Go backend** for system watches, cryptography, and network operations, and a highly responsive **React/TypeScript frontend** styled with Tailwind CSS and animated using `motion` (fka framer-motion).

Below is the complete, documented repository folder architecture:

```text
gosync/
├── go-backend/                  # Core Desktop Go Backend Package
│   ├── main.go                  # Launches Wails application context, system tray menus & window setups
│   ├── app.go                   # JS-Go Bridge Bindings & master passphrase validation layer
│   ├── go.mod                   # Go module manifest containing dependency locked requirements
│   ├── go.sum                   # Secure checksum integrity manifest for Go modules
│   │
│   ├── database/                # SQLite Local Database Module
│   │   └── sqlite.go            # Migrations, schema init, safe multi-thread queries, indexing & logger helpers
│   │
│   ├── security/                # Crytographic Engine Module
│   │   └── argon2.go            # Key derivation (Argon2 / PBKDF2) & military-grade AES-256-GCM cipher engines
│   │
│   ├── syncengine/              # Core Replication & Watcher Daemon
│   │   ├── engine.go            # Thread-safe worker pools, checksum comparisons & chunk upload channels
│   │   └── watcher.go           # fsnotify recursive directory changes watch & state debouncing
│   │
│   └── providers/               # Multi-Cloud Client Registries
│       └── providers.go         # REST integrations for Google Drive, Microsoft OneDrive, & Dropbox API
│
├── src/                         # High-Fidelity Desktop GUI (React v19 + TypeScript)
│   ├── main.tsx                 # Frontend main bootstrap mounting the core App context
│   ├── App.tsx                  # Primary router wrapper containing OS/System poller & UI layout coordinator
│   ├── types.ts                 # Shared Type Definitions (SyncFolder, CloudProvider, SyncLog, preferences)
│   ├── index.css                # Global styles, scrollbar aesthetics, and tailwind typography imports
│   │
│   └── components/              # Modular UI Component Views
│       ├── LockScreen.tsx       # Master Password verification, key initialization and credential gateway
│       ├── DashboardView.tsx    # Real-time synchronization progress, speed meters, and health status indicators
│       ├── FoldersView.tsx      # Directory mapping manager, synchronizer direction, and backup rules
│       ├── ProvidersView.tsx    # Multi-cloud auth keys registry & OAuth2 credential setup manager
│       ├── LogsView.tsx         # Monospace logs terminal console with advanced search, level and tag filter
│       └── SettingsView.tsx     # Thread capacity, throttle bandwidth rules, and master key rotation
│
├── .env.example                 # Template for mock full-stack server endpoints secrets
├── .gitignore                   # Directories and temporary locks excluded from continuous versioning
├── index.html                   # HTML Entry template invoked by Vite and Wails webview layers
├── package.json                 # Node package configuration, development servers, & bundle utilities
├── tsconfig.json                # TypeScript configurations detailing module resolution and strict constraints
├── vite.config.ts               # Vite bundler build-time setup using Tailwind and React post-processors
└── server.ts                    # Full-Stack Mock Development and Live Sync Web Connection Server
```

### Module Breakdown & Responsibility Flow
- **`app.go` (Wails Bindings)**: Exposes APIs directly to the JavaScript frontend. All methods called from the React GUI (like `ConnectProvider`, `AddFolderPair`, etc.) land here and pass variables down to target backend subsystems securely.
- **`syncengine` (Dual Daemon System)**: 
  - The **Watcher (`watcher.go`)** registers filesystem triggers. High-volume, rapid modifications are throttled with a 2-second debounce buffer to save system resources.
  - The **Engine (`engine.go`)** computes checksum discrepancies, enqueues transfer jobs into buffered Go channels, and allocates them across thread-limited concurrent goroutines.
- **`security` (Military-Grade Vault)**: Derives high-entropy ciphers from the Master password on launch, completely deleting ciphers from memory upon lock sessions. No passwords or tokens are stored raw inside SQLite.
- **`database` (Local SQLite File)**: Powered by `modernc.org/sqlite` (a **pure Go driver** requiring absolutely NO CGO setup), facilitating worry-free, cross-compiled local SQLite indices.

---

## 🛡️ Core Security System

GoSync implements strict security structures to ensure localized credential protection:
1. **Master Password Hashing**: On first launch, the user defines a master password, compiled immediately into an **Argon2 / bcrypt** hash inside the SQLite database.
2. **AES-256-GCM Encryption**: Stored Cloud Provider connection keys (OAuth tokens, client secrets) are encrypted using Advanced Encryption Standard (AES) under **Galois/Counter Mode (GCM)**. The key is derived dynamically using **PBKDF2/SHA-256** on unlock.
3. **Purgable Memory State**: The plaintext password and AES key are stored purely in-memory while the GUI session is unlocked. Locking or closing the application disposes of these keys from memory immediately.

---

## 🚀 How It Works (Sync Engine Cycle)

1. **Native OS Watcher**: The `fsnotify` daemon scans recursive directories. 
2. **State Debounce**: When multiple rapid adjustments happen (e.g., code compilation, repetitive log writing), a thread-safe 2-second debounce buffer prevents excessive duplicate triggers.
3. **Local Index Scans**: File edits trigger a checksum comparison (**MD5**) against SQLite indexes to locate modifications.
4. **Worker Pool Queues**: Modified files are split into transfer tasks and thrown into a buffered Go channel. A pool of bounded concurrent Worker Goroutines consumes these jobs and initiates chunked REST uploads based on configurable bandwidth throttle rules.

---

## ☁️ Provider API Configurations

To link GoSync with official provider REST services:

### 1. Google Drive API
1. Head to the [Google Cloud Console](https://console.cloud.google.com/).
2. Initialize a project, search for the **Google Drive API**, and click **Enable**.
3. Create an **OAuth Client ID** under credentials. Set redirection URIs to `http://localhost:3000` (Wails loopback).
4. Register the Client ID and Secret under the **Cloud Accounts** tab in the GoSync panel.

### 2. Microsoft OneDrive (Graph API)
1. Go to the [Microsoft Azure Portal](https://portal.azure.com/).
2. Select **App Registrations** and click **New Registration**.
3. Set the application scope type and paste redirect links to `http://localhost:3000`.
4. Create a Client Secret under **Certificates & Secrets** and store it encrypted in GoSync.

### 3. Dropbox Core API
1. Access the [Dropbox App Console](https://www.dropbox.com/developers/apps).
2. Create an App choosing **Scoped Access** and **Full Dropbox** access.
3. Set the redirect URI parameters. Copy the Client key and Client Secret and populate the accounts manager.

---

## 📦 Complete Installation & Setup Guide

GoSync can be set up in development mode, compiled into native distributables, or run inside the web developer's full-stack environment.

### 📋 System Prerequisites

Ensure you have the following frameworks pre-installed on your workstation:

| Prerequisite | Minimum Required Version | Purpose |
| :--- | :--- | :--- |
| **Go Compiler** | Go 1.21+ | To compile the core synchronizer backend and SQLite drivers |
| **Node.js** | Node.js 18.x+ (NPM 9+) | Packages, compiles, and optimizes frontend assets (JS/CSS) |
| **Wails CLI** | Wails v2.x | Builds and bundles Go backend bindings with Vite webview engines |
| **C / GCC Compiler** | *None!* | **Zero CGO Required.** Uses safe pure-Go SQLite for seamless compilation |

#### Installing Wails CLI
To install Wails CLI globally, execute:
```bash
go install github.com/wailsapp/wails/v2/cmd/wails@latest
```
Ensure your Go bin directory (e.g., `~/go/bin`) is present in your system's global environment `$PATH`.

---

### 💻 Step-by-Step Local Setup

#### 1. Setup Frontend Dependencies
Navigate to your repository root and install React Node packages:
```bash
npm install
```

#### 2. Local Full-Stack Development
If you want to run the application's dev ecosystem (including the interactive local Express server):
```bash
# Spin up both Express backend mock server and Vite web client hot-reloaders
npm run dev
```
Open a browser to access the developmental interface inside `http://localhost:3000`.

#### 3. Wails Desktop App Development Live-Reloading
If you are developing the desktop application natively with full access to filesystem hooks and OS triggers, launch Wails Dev mode:
```bash
wails dev
```
*Wails will automatically hot-reload the React GUI when you make changes inside `/src` and re-compile binary headers if you alter Go source codes.*

---

### Shell Script Automatic Compilation Builder

The repository includes a ready-made compiling automation script inside `go-backend/build.sh`.

To make it executable and run it:
```bash
chmod +x go-backend/build.sh
./go-backend/build.sh
```

---

### 📦 Cross-Platform Compilation

Wails supports cross-compiling high-efficiency static binary installers directly from standard terminals.

#### Build for Windows (.exe Installer)
Outputs a fully optimized, standalone executable built specifically for 64-bit platforms:
```bash
wails build -platform windows/amd64 -clean
```

#### Build for Linux (Native AppImage & Executable)
Compiles for Unix dependencies including lightweight compression wrappers:
```bash
wails build -platform linux/amd64 -clean
```

#### Build for macOS (.app Application Bundle)
Optimizes build vectors with Apple's bundle specs. It supports building dual-architecture universal binaries (Intel & Apple Silicon M1/M2/M3 chips):
```bash
wails build -platform darwin/universal -clean
```

---

## 📝 SQLite Database Schema Reference

The internal database consists of five unified structural indexing sheets:
- `global_settings`: Persistent configuration values.
- `cloud_providers`: Connected service records encrypted under AES.
- `sync_folders`: Folders configurations, sync mode constants, and backup variables.
- `file_index`: Differential tracking database holding historic modification sizes, timestamps, and MD5 hashes.
- `audit_logs`: Detailed runtime and synchronization diagnostic trail reports.
- `queue_state`: Transfer tracking states for dynamic retry recovery upon network drops.

---

## 🛠️ Troubleshooting & Support Common Queries

*   **Error: `wails command not found` on terminal triggers**
    Ensure your Go binaries are mapped perfectly. Add this snippet inside your `~/.zshrc` or `~/.bashrc`:
    ```bash
    export PATH=$PATH:$(go env GOPATH)/bin
    ```
*   **Error: SQLite thread locks or directory issues**
    GoSync uses a localized WAL (Write-Ahead Logging) database layer mapped specifically to local paths. On Windows systems, ensure your directory paths always use escaped backslashes (`C:\\Users\\...`) or standard forward slashes (`C:/Users/...`) when defining folder pairs. Ignored files are filtered dynamically on change events.
