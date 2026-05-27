package main

import (
	"context"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"time"

	"gosync/database"
	"gosync/security"
	"gosync/syncengine"
)

// App struct manages application state
type App struct {
	ctx            context.Context
	db             *database.DBManager
	engine         *syncengine.SyncEngine
	watcher        *syncengine.FolderWatcher
	masterPassword string // Kept in memory only while application is unlocked
	unlocked       bool
	dbDir          string
	mu             sync.Mutex
}

// NewApp creates a new App struct
func NewApp() *App {
	// Standard OS path configurations
	home, _ := os.UserHomeDir()
	dbDir := filepath.Join(home, ".gosync")
	return &App{
		dbDir:    dbDir,
		unlocked: false,
	}
}

// startup is called when the Wails application starts
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
	db, err := database.NewDBManager(a.dbDir)
	if err != nil {
		panic(fmt.Sprintf("Failed to initialize system database: %v", err))
	}
	a.db = db

	// Check if master password is set
	pwdHash, _ := a.db.GetSetting("master_password_hash")
	_ = pwdHash // Frontend will prompt based on whether this is empty

	// Initialize Sync engine
	a.engine = syncengine.NewSyncEngine(db, 3)

	// Setup fsnotify watchers
	triggerChan := make(chan string, 100)
	watcher, err := syncengine.NewFolderWatcher(triggerChan, ctx)
	if err == nil {
		a.watcher = watcher
		a.watcher.StartEventLoop()

		// Run a simple background thread to trigger folder sync on file modifications
		go func() {
			for {
				select {
				case <-ctx.Done():
					return
				case folderID := <-triggerChan:
					_ = a.TriggerSyncFolder(folderID)
				}
			}
		}()
	}
}

// SetMasterPassword initializes password on first-time launch
func (a *App) SetMasterPassword(password string) (bool, error) {
	a.mu.Lock()
	defer a.mu.Unlock()

	hash, err := security.HashPassword(password)
	if err != nil {
		return false, err
	}

	salt, err := security.GenerateRandomSalt()
	if err != nil {
		return false, err
	}

	err = a.db.SaveSetting("master_password_hash", hash)
	if err != nil {
		return false, err
	}

	err = a.db.SaveSetting("encryption_salt", salt)
	if err != nil {
		return false, err
	}

	a.masterPassword = password
	a.unlocked = true
	return true, nil
}

// IsMasterPasswordSet verifies if user already did initial onboarding setup
func (a *App) IsMasterPasswordSet() bool {
	hash, err := a.db.GetSetting("master_password_hash")
	return err == nil && len(hash) > 0
}

// UnlockSession unlocks setting panels and decrypts background credentials
func (a *App) UnlockSession(password string) (bool, error) {
	a.mu.Lock()
	defer a.mu.Unlock()

	hash, err := a.db.GetSetting("master_password_hash")
	if err != nil || len(hash) == 0 {
		return false, errors.New("master password not set yet")
	}

	if !security.CheckPasswordHash(password, hash) {
		return false, errors.New("incorrect password")
	}

	a.masterPassword = password
	a.unlocked = true
	return true, nil
}

// LockSession discards master key from memory
func (a *App) LockSession() {
	a.mu.Lock()
	defer a.mu.Unlock()

	a.masterPassword = ""
	a.unlocked = false
}

// IsUnlocked returns lock status
func (a *App) IsUnlocked() bool {
	return a.unlocked
}

// AddFolder registers a folder pair
func (a *App) AddFolder(name, localPath, remotePath, providerID, direction string, backupEnabled bool, backupPath string) error {
	if !a.unlocked {
		return errors.New("unauthorized: application is locked")
	}

	id := fmt.Sprintf("folder_%d", time.Now().UnixNano())
	backupVal := 0
	if backupEnabled {
		backupVal = 1
	}

	_, err := a.db.Conn.Exec(
		`INSERT INTO sync_folders (id, name, local_path, remote_path, provider_id, direction, backup_enabled, backup_path, enabled)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
		id, name, localPath, remotePath, providerID, direction, backupVal, backupPath,
	)
	if err != nil {
		return err
	}

	// Register in fsnotify file watcher monitor
	if a.watcher != nil {
		_ = a.watcher.AddFolder(id, localPath)
	}

	return nil
}

// ConnectProvider saves credentials encrypted with AES-256-GCM
func (a *App) ConnectProvider(id, name, provType, email, tokensJSON string) error {
	if !a.unlocked {
		return errors.New("unauthorized: session is locked")
	}

	salt, err := a.db.GetSetting("encryption_salt")
	if err != nil || len(salt) == 0 {
		return errors.New("encryption salt missing, reset credentials")
	}

	encrypted, err := security.Encrypt(tokensJSON, a.masterPassword, salt)
	if err != nil {
		return fmt.Errorf("failed securely encrypting tokens: %w", err)
	}

	now := time.Now().Format(time.RFC3339)
	_, err = a.db.Conn.Exec(
		`INSERT OR REPLACE INTO cloud_providers (id, name, type, email, encrypted_tokens, connected_at)
		 VALUES (?, ?, ?, ?, ?, ?)`,
		id, name, provType, email, encrypted, now,
	)
	return err
}

// GetDecryptedTokens retrieves and decrypts the provider's token safely using the in-memory master key
func (a *App) GetDecryptedTokens(id string) (string, error) {
	if !a.unlocked {
		return "", errors.New("session is locked")
	}

	var encrypted, salt string
	err := a.db.Conn.QueryRow("SELECT encrypted_tokens FROM cloud_providers WHERE id = ?", id).Scan(&encrypted)
	if err != nil {
		return "", err
	}

	salt, err = a.db.GetSetting("encryption_salt")
	if err != nil {
		return "", err
	}

	return security.Decrypt(encrypted, a.masterPassword, salt)
}

// TriggerSyncFolder runs full folder scanning and pushes sync jobs to workers
func (a *App) TriggerSyncFolder(folderID string) error {
	// Simple validation
	var localPath, backupPath, direction string
	var backupEnabled int
	err := a.db.Conn.QueryRow(
		"SELECT local_path, backup_path, backup_enabled, direction FROM sync_folders WHERE id = ?",
		folderID,
	).Scan(&localPath, &backupPath, &backupEnabled, &direction,
	)
	if err != nil {
		return err
	}

	// Execute differential updates in workers queue
	jobsChan := make(chan syncengine.SyncJob, 10)
	var wg sync.WaitGroup
	a.engine.StartJobPool(jobsChan, &wg)

	// Scanning files and producing tasks dynamically...
	go func() {
		defer close(jobsChan)
		_ = filepath.Walk(localPath, func(path string, info os.FileInfo, err error) error {
			if err != nil || info.IsDir() {
				return nil
			}

			// Add upload jobs for bidirectional/upload actions
			if direction == "bidirectional" || direction == "upload" {
				jobsChan <- syncengine.SyncJob{
					ID:        fmt.Sprintf("job_%d", time.Now().UnixNano()),
					FolderID:  folderID,
					LocalPath: path,
					RemoteKey: filepath.Base(path),
					Action:    "upload",
					Size:      info.Size(),
					Retry:     3,
				}
			}

			// Add backup job if configured
			if backupEnabled == 1 && backupPath != "" {
				jobsChan <- syncengine.SyncJob{
					ID:        fmt.Sprintf("job_%d", time.Now().UnixNano()),
					FolderID:  folderID,
					LocalPath: path,
					RemoteKey: backupPath, // Destination
					Action:    "backup",
					Size:      info.Size(),
					Retry:     2,
				}
			}

			return nil
		})
	}()

	// Wait asynchronously for jobs pool to finish
	go func() {
		wg.Wait()
	}()

	return nil
}

// Shutdown closes sqlite handles cleanly
func (a *App) domshutdown() {
	if a.db != nil {
		_ = a.db.Close()
	}
	if a.engine != nil {
		a.engine.Shutdown()
	}
}
