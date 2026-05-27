# GoSync Backend Module Documentation

This directory contains the core **Go backend** for the GoSync File Synchronizer application. Driven by high-concurrency Go models, thread-safe SQLite mappings, recursive filesystem watches, and OAuth2 connections, it functions as the secure engine beneath the high-fidelity React GUI.

---

## 🏗️ Folder Architecture & Core Packages

```text
go-backend/
├── main.go                  # Main entry point: initializes Wails, mounts system tray context & sets up window structures
├── app.go                   # Primary bridge interface binding Wails-to-Frontend communication; controls auth states
├── go.mod                   # Go package dependencies lockfile (Go 1.21)
├── go.sum                   # Secure integrity checksum reference for third-party Go modules
│
├── database/                # Local Persistence Engine
│   └── sqlite.go            # Initializes local indexes, schema tables migration, WAL mode enabling & query buffers
│
├── security/                # Cryptography & Core Vault (Zero-Leak Minded)
│   └── argon2.go            # User authentication verification (Argon2 / bcrypt) & localized AES-256-GCM encryption ciphers
│
├── syncengine/              # System Watchers & Parallel Replicator Queue
│   ├── watcher.go           # fsnotify recursive workspace monitors with 2-second action debounce mechanics
│   └── engine.go            # State indices checksum validation (MD5 blocks) & thread-safe worker execution pools
│
└── providers/               # Cloud Target Adapter Interfaces
    └── providers.go         # Low-level REST protocols, multipart chunked upload streams & OAuth2 setups for Google, OneDrive, & Dropbox
```

---

## 🛠️ Micro-Architecture Specifications

### 1. The Main Lifecycle & Wails Boot (`main.go`)
- Establishes the OS desktop context, window size restrictions, and visual parameters.
- Links application callbacks to the system's tray context menu (pause/unpause core engines directly from OS panels).
- Instantiates a persistent instance of the App struct to coordinate communication.

### 2. JS-to-Go Bridge API Bindings (`app.go`)
- Exposes a unified set of Go methods directly to the JavaScript environment via Wails compiler tags.
- Manages locked/unlocked memory contexts. Plaintext keys and authorization profiles are kept in volatile secure arrays and swept completely empty upon lock trigger to prevent RAM dumping vulnerabilities.

### 3. Local Database & SQLite Indexes (`database/sqlite.go`)
- Embedded SQL tables mapping matching files, metadata signatures, sync configurations, logs, and queue retries.
- Built utilizing **`modernc.org/sqlite`**, a pure Go implementation of SQLite. 
- **NO CGO IS REQUIRED**, which facilitates painless environment setup and seamless cross-platform desktop compilation.
- Configures SQLite in Write-Ahead Logging (WAL) mode for multi-threaded Concurrent Read/Write operations.

### 4. Recursive fsnotify Workspace Daemon (`syncengine/watcher.go`)
- Listens to nested system directories recursively.
- Employs a thread-safe debounce mechanism to bundle multiple close-successive filesystem file-writes into a single structured indexing task.

### 5. Multi-Threaded Sync Pool Queue (`syncengine/engine.go`)
- Operates on thread limits dictated by preferred configuration parameters.
- Compares real-time checksum MD5 strings against database snapshots.
- Dispatches individual uploads concurrently through Go channels using bounded Goroutine worker pools.

---

## ⚙️ Compiling and Testing Standalone Backend

### Prerequisite Checklist
- **Go 1.21+ Compiler** (configured within your local shell `$PATH`).
- Node package manager dependencies pre-installed inside the project root for local assets pipeline.

### Command Execution Guides

#### Run Backend Dev Server
To boot standard hot-reloading desktop preview pools:
```bash
wails dev
```

#### Run Internal Linter Verification
```bash
go vet ./...
```

#### Manual Packaging Builds
```bash
wails build -platform <os-target>/<arch-target> -clean
```
For customized deployment parameters, utilize the provided deployment automated script:
```bash
chmod +x build.sh
./build.sh
```
