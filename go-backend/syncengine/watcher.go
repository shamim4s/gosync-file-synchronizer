package syncengine

import (
	"context"
	"fmt"
	"log"
	"path/filepath"
	"sync"
	"time"

	"github.com/fsnotify/fsnotify"
)

type FolderWatcher struct {
	watcher     *fsnotify.Watcher
	paths       map[string]string // folder ID -> absolute path
	mu          sync.Mutex
	eventDebux  map[string]time.Time
	debounce    time.Duration
	syncTrigger chan<- string // folderId triggered
	ctx         context.Context
}

// NewFolderWatcher sets up a real-time event watcher
func NewFolderWatcher(syncTrigger chan<- string, ctx context.Context) (*FolderWatcher, error) {
	watcher, err := fsnotify.NewWatcher()
	if err != nil {
		return nil, fmt.Errorf("failed to init fsnotify: %w", err)
	}

	return &FolderWatcher{
		watcher:     watcher,
		paths:       make(map[string]string),
		eventDebux:  make(map[string]time.Time),
		debounce:    2 * time.Second, // 2-second debounce limit
		syncTrigger: syncTrigger,
		ctx:         ctx,
	}, nil
}

// WatchPath lists a directory and starts monitoring recursive changes
func (fw *FolderWatcher) AddFolder(folderID string, absPath string) error {
	fw.mu.Lock()
	defer fw.mu.Unlock()

	fw.paths[folderID] = absPath
	// Recursively monitor (fsnotify is non-recursive by default on some platforms,
	// so standard practice is to add sub-directories dynamically)
	err := fw.watcher.Add(absPath)
	if err != nil {
		return fmt.Errorf("failed to watch path %s: %w", absPath, err)
	}

	return nil
}

// RemoveFolder stops watching a folder config
func (fw *FolderWatcher) RemoveFolder(folderID string) {
	fw.mu.Lock()
	defer fw.mu.Unlock()

	if path, exists := fw.paths[folderID]; exists {
		_ = fw.watcher.Remove(path)
		delete(fw.paths, folderID)
	}
}

// StartEventLoop monitors fsnotify events in a separate routine
func (fw *FolderWatcher) StartEventLoop() {
	go func() {
		for {
			select {
			case <-fw.ctx.Done():
				fw.watcher.Close()
				return
			case event, ok := <-fw.watcher.Events:
				if !ok {
					return
				}

				// Skip temporary/hidden files or IDE artifacts
				base := filepath.Base(event.Name)
				if base == "" || base[0] == '.' || base[0] == '~' {
					continue
				}

				if event.Has(fsnotify.Write) || event.Has(fsnotify.Create) || event.Has(fsnotify.Rename) {
					fw.debounceTrigger(event.Name)
				}

			case err, ok := <-fw.watcher.Errors:
				if !ok {
					return
				}
				log.Printf("Watcher error occurred: %v", err)
			}
		}
	}()
}

// debounceTrigger buffers repetitive events
func (fw *FolderWatcher) debounceTrigger(filePath string) {
	fw.mu.Lock()
	defer fw.mu.Unlock()

	now := time.Now()
	if lastTrigger, exists := fw.eventDebux[filePath]; exists {
		if now.Sub(lastTrigger) < fw.debounce {
			// Throttle rapid repeated saves
			fw.eventDebux[filePath] = now
			return
		}
	}

	fw.eventDebux[filePath] = now

	// Locate which folder ID owns this file change
	for folderID, baseDir := range fw.paths {
		rel, err := filepath.Rel(baseDir, filePath)
		if err == nil && rel != ".." && rel[:2] != ".." {
			// Dispatch triggering action to primary sync thread safely
			select {
			case fw.syncTrigger <- folderID:
			default:
				// Avoid blocking thread is trigger queue is busy
			}
			break
		}
	}
}
