package database

import (
	"database/sql"
	"fmt"
	"os"
	"path/filepath"

	_ "modernc.org/sqlite"
)

type DBManager struct {
	Conn *sql.DB
}

// NewDBManager sets up a connection to the local SQLite database.
func NewDBManager(dbDir string) (*DBManager, error) {
	if err := os.MkdirAll(dbDir, 0755); err != nil {
		return nil, fmt.Errorf("failed to create directory: %w", err)
	}

	dbPath := filepath.Join(dbDir, "gosync.db")
	db, err := sql.Open("sqlite", dbPath)
	if err != nil {
		return nil, fmt.Errorf("failed to open sqlite database: %w", err)
	}

	// Enable WAL mode for high concurrent performance (worker pool queue writes)
	if _, err := db.Exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;"); err != nil {
		db.Close()
		return nil, fmt.Errorf("failed to configure WAL mode: %w", err)
	}

	manager := &DBManager{Conn: db}
	if err := manager.migrate(); err != nil {
		db.Close()
		return nil, fmt.Errorf("migration run failed: %w", err)
	}

	return manager, nil
}

// migrate creates target tables schemas
func (m *DBManager) migrate() error {
	queries := []string{
		// 1. Settings Table
		`CREATE TABLE IF NOT EXISTS global_settings (
			key TEXT PRIMARY KEY,
			value TEXT NOT NULL
		);`,

		// 2. Cloud Providers Credentials Store (encrypted tokens with AES)
		`CREATE TABLE IF NOT EXISTS cloud_providers (
			id TEXT PRIMARY KEY,
			name TEXT NOT NULL,
			type TEXT NOT NULL,
			email TEXT,
			encrypted_tokens TEXT,
			connected_at TEXT
		);`,

		// 3. Folders Sync Configuration Table
		`CREATE TABLE IF NOT EXISTS sync_folders (
			id TEXT PRIMARY KEY,
			name TEXT NOT NULL,
			local_path TEXT NOT NULL,
			remote_path TEXT NOT NULL,
			provider_id TEXT NOT NULL,
			direction TEXT NOT NULL, -- bidirectional, upload, download
			enabled INTEGER DEFAULT 1,
			last_sync_time TEXT,
			ignore_patterns TEXT,    -- JSON string list
			backup_enabled INTEGER DEFAULT 0,
			backup_path TEXT,
			backup_versioning INTEGER DEFAULT 0,
			backup_retention_days INTEGER DEFAULT 30,
			FOREIGN KEY(provider_id) REFERENCES cloud_providers(id)
		);`,

		// 4. Local DB Database File Cache Index (for incremental change tracking)
		`CREATE TABLE IF NOT EXISTS file_index (
			folder_id TEXT,
			file_path TEXT,          -- Relative path
			file_size INTEGER NOT NULL,
			modified_time TEXT NOT NULL,
			checksum TEXT NOT NULL,
			version INTEGER DEFAULT 1,
			last_synced_at TEXT NOT NULL,
			PRIMARY KEY(folder_id, file_path),
			FOREIGN KEY(folder_id) REFERENCES sync_folders(id) ON DELETE CASCADE
		);`,

		// 5. Transfer Audit Logging Logger
		`CREATE TABLE IF NOT EXISTS audit_logs (
			id TEXT PRIMARY KEY,
			timestamp TEXT NOT NULL,
			level TEXT NOT NULL,     -- info, warn, error, debug
			message TEXT NOT NULL,
			folder_name TEXT,
			file_name TEXT,
			provider_type TEXT
		);`,

		// 6. Current Queue Sync state for resumes/reconnect recovery
		`CREATE TABLE IF NOT EXISTS queue_state (
			id TEXT PRIMARY KEY,
			folder_id TEXT NOT NULL,
			file_name TEXT NOT NULL,
			size INTEGER NOT NULL,
			progress INTEGER DEFAULT 0,
			speed INTEGER DEFAULT 0,
			status TEXT NOT NULL,    -- queued, running, completed, failed
			action TEXT NOT NULL,    -- upload, download, delete, backup
			direction TEXT NOT NULL,
			retries INTEGER DEFAULT 0
		);`,
	}

	for _, q := range queries {
		if _, err := m.Conn.Exec(q); err != nil {
			return err
		}
	}
	return nil
}

// SaveSetting sets a value in global_settings
func (m *DBManager) SaveSetting(key, val string) error {
	_, err := m.Conn.Exec("INSERT OR REPLACE INTO global_settings (key, value) VALUES (?, ?)", key, val)
	return err
}

// GetSetting retrieves a configuration
func (m *DBManager) GetSetting(key string) (string, error) {
	var val string
	err := m.Conn.QueryRow("SELECT value FROM global_settings WHERE key = ?", key).Scan(&val)
	if err == sql.ErrNoRows {
		return "", nil
	}
	return val, err
}

// LogSync records an audit transaction
func (m *DBManager) LogSync(id, stamp, lvl, msg, fld, filename, provider string) error {
	_, err := m.Conn.Exec(
		"INSERT INTO audit_logs (id, timestamp, level, message, folder_name, file_name, provider_type) VALUES (?, ?, ?, ?, ?, ?, ?)",
		id, stamp, lvl, msg, fld, filename, provider,
	)
	return err
}

// Close destroys db connections
func (m *DBManager) Close() error {
	if m.Conn != nil {
		return m.Conn.Close()
	}
	return nil
}
