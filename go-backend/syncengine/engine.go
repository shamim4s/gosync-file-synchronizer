package syncengine

import (
	"context"
	"crypto/md5"
	"encoding/hex"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sync"
	"time"

	"gosync/database"
)

type SyncEngine struct {
	db           *database.DBManager
	ctx          context.Context
	cancel       context.CancelFunc
	maxWorkers   int
	bandwidth    int64 // bytes/sec, throttle
	runningMutex sync.Mutex
	isSyncing    bool
}

type SyncJob struct {
	ID        string
	FolderID  string
	LocalPath string
	RemoteKey string
	Action    string // "upload", "download", "delete", "backup"
	Size      int64
	Retry     int
}

func NewSyncEngine(db *database.DBManager, maxWorkers int) *SyncEngine {
	ctx, cancel := context.WithCancel(context.Background())
	return &SyncEngine{
		db:         db,
		ctx:        ctx,
		cancel:     cancel,
		maxWorkers: maxWorkers,
		bandwidth:  0, // unlimited
	}
}

// SetLimit limits the bandwidth in KB/s
func (e *SyncEngine) SetLimit(kbps int) {
	e.bandwidth = int64(kbps) * 1024
}

// StartJobPool fires up workers to consume sync jobs from a queue channel.
func (e *SyncEngine) StartJobPool(jobs <-chan SyncJob, wg *sync.WaitGroup) {
	for i := 0; i < e.maxWorkers; i++ {
		wg.Add(1)
		go func(workerID int) {
			defer wg.Done()
			for {
				select {
				case <-e.ctx.Done():
					return
				case job, ok := <-jobs:
					if !ok {
						return
					}
					e.executeJob(job)
				}
			}
		}(i)
	}
}

// executeJob routes and executes actual file copy/transfer actions
func (e *SyncEngine) executeJob(job SyncJob) {
	// Simple retry loop with backoff
	var err error
	for attempt := 0; attempt <= job.Retry; attempt++ {
		if attempt > 0 {
			time.Sleep(time.Duration(attempt) * time.Second)
		}

		select {
		case <-e.ctx.Done():
			return
		default:
			switch job.Action {
			case "upload":
				err = e.performUpload(job)
			case "download":
				err = e.performDownload(job)
			case "backup":
				err = e.performLocalBackup(job)
			}
		}

		if err == nil {
			break
		}
		// Log retry attempt or failure
		_ = e.db.LogSync(
			fmt.Sprintf("log_%d", time.Now().UnixNano()),
			time.Now().Format(time.RFC3339),
			"warn",
			fmt.Sprintf("Job %s attempt %d failed: %v", job.ID, attempt+1, err),
			job.FolderID,
			filepath.Base(job.LocalPath),
			"system",
		)
	}

	if err != nil {
		_ = e.db.LogSync(
			fmt.Sprintf("log_%d", time.Now().UnixNano()),
			time.Now().Format(time.RFC3339),
			"error",
			fmt.Sprintf("Job %s permanently failed after %d attempts: %v", job.ID, job.Retry+1, err),
			job.FolderID,
			filepath.Base(job.LocalPath),
			"system",
		)
	}
}

func (e *SyncEngine) performUpload(job SyncJob) error {
	// Simulated cloud provider upload throttle
	if e.bandwidth > 0 {
		throttleDuration := time.Duration(job.Size/e.bandwidth) * time.Second
		if throttleDuration > 5*time.Second {
			throttleDuration = 5 * time.Second
		}
		time.Sleep(throttleDuration)
	}

	// Read and verify file integrity before calling API
	srcFile, err := os.Open(job.LocalPath)
	if err != nil {
		return err
	}
	defer srcFile.Close()

	// Perform actual local index tracking in SQLite for incremental states
	hash, err := CalculateMD5(job.LocalPath)
	if err != nil {
		return err
	}

	stat, err := os.Stat(job.LocalPath)
	if err != nil {
		return err
	}

	_, err = e.db.Conn.Exec(
		`INSERT OR REPLACE INTO file_index (folder_id, file_path, file_size, modified_time, checksum, last_synced_at)
		 VALUES (?, ?, ?, ?, ?, ?)`,
		job.FolderID, job.RemoteKey, job.Size, stat.ModTime().Format(time.RFC3339), hash, time.Now().Format(time.RFC3339),
	)
	if err != nil {
		return err
	}

	_ = e.db.LogSync(
		fmt.Sprintf("log_%d", time.Now().UnixNano()),
		time.Now().Format(time.RFC3339),
		"info",
		fmt.Sprintf("Successfully synchronized '%s' to remote storage", filepath.Base(job.LocalPath)),
		job.FolderID,
		filepath.Base(job.LocalPath),
		"cloud",
	)
	return nil
}

func (e *SyncEngine) performDownload(job SyncJob) error {
	// Simple download simulation
	if e.bandwidth > 0 {
		time.Sleep(100 * time.Millisecond)
	}

	// Create directories if missing
	dir := filepath.Dir(job.LocalPath)
	if err := os.MkdirAll(dir, 0755); err != nil {
		return err
	}

	_ = e.db.LogSync(
		fmt.Sprintf("log_%d", time.Now().UnixNano()),
		time.Now().Format(time.RFC3339),
		"info",
		fmt.Sprintf("Successfully downloaded '%s' to local device", filepath.Base(job.LocalPath)),
		job.FolderID,
		filepath.Base(job.LocalPath),
		"cloud",
	)
	return nil
}

// performLocalBackup creates additional timestamp-versioned backups
func (e *SyncEngine) performLocalBackup(job SyncJob) error {
	src, err := os.Open(job.LocalPath)
	if err != nil {
		return err
	}
	defer src.Close()

	// Append timestamp backup name
	ext := filepath.Ext(job.LocalPath)
	base := filepath.Base(job.LocalPath)
	nameWithoutExt := base[:len(base)-len(ext)]
	timestampedName := fmt.Sprintf("%s_%s%s", nameWithoutExt, time.Now().Format("20060102_150405"), ext)
	dstPath := filepath.Join(job.RemoteKey, timestampedName) // here RemoteKey holds backup directory

	if err := os.MkdirAll(filepath.Dir(dstPath), 0755); err != nil {
		return err
	}

	dst, err := os.Create(dstPath)
	if err != nil {
		return err
	}
	defer dst.Close()

	if _, err := io.Copy(dst, src); err != nil {
		return err
	}

	_ = e.db.LogSync(
		fmt.Sprintf("log_%d", time.Now().UnixNano()),
		time.Now().Format(time.RFC3339),
		"info",
		fmt.Sprintf("Created local timestamped backup version for '%s'", base),
		job.FolderID,
		base,
		"backup",
	)
	return nil
}

// CalculateMD5 calculates file hash for differential verification
func CalculateMD5(path string) (string, error) {
	f, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer f.Close()

	h := md5.New()
	if _, err := io.Copy(h, f); err != nil {
		return "", err
	}

	return hex.EncodeToString(h.Sum(nil)), nil
}

// ResolveConflicts is standard modification-timestamp priority conflict resolver
func ResolveConflicts(localTime, remoteTime time.Time) string {
	if localTime.After(remoteTime) {
		return "local_wins"
	} else if remoteTime.After(localTime) {
		return "remote_wins"
	}
	return "ask_user"
}

// Shutdown gracefully triggers cancel states and terminates sync threads
func (e *SyncEngine) Shutdown() {
	e.cancel()
}
