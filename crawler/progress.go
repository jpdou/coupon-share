package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"time"
)

const (
	statusDone   = "done"
	statusEmpty  = "empty"
	statusFailed = "failed"
)

type progressEntry struct {
	Status    string `json:"status"`
	Offers    int    `json:"offers,omitempty"`
	Source    string `json:"source,omitempty"`
	Error     string `json:"error,omitempty"`
	UpdatedAt string `json:"updatedAt"`
}

type progressFile struct {
	mu        sync.Mutex
	Version   int                      `json:"version"`
	Merchants map[string]progressEntry `json:"merchants"`
}

func loadProgress(path string) (*progressFile, error) {
	progress := &progressFile{Version: 1, Merchants: map[string]progressEntry{}}
	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return progress, nil
		}
		return nil, fmt.Errorf("read progress %s: %w", path, err)
	}
	if err := json.Unmarshal(data, progress); err != nil {
		return nil, fmt.Errorf("decode progress %s: %w", path, err)
	}
	if progress.Merchants == nil {
		progress.Merchants = map[string]progressEntry{}
	}
	if progress.Version == 0 {
		progress.Version = 1
	}
	return progress, nil
}

// settled reports whether a merchant can be skipped on resume: it was crawled
// successfully or is known to have no offers. Failed entries are retried.
func (p *progressFile) settled(slug string) bool {
	p.mu.Lock()
	defer p.mu.Unlock()

	entry, ok := p.Merchants[slug]
	if !ok {
		return false
	}
	return entry.Status == statusDone || entry.Status == statusEmpty
}

func (p *progressFile) record(slug, status string, offers int, source string, err error) {
	p.mu.Lock()
	defer p.mu.Unlock()

	entry := progressEntry{
		Status:    status,
		Offers:    offers,
		Source:    source,
		UpdatedAt: time.Now().UTC().Format(time.RFC3339),
	}
	if err != nil {
		entry.Error = err.Error()
	}
	p.Merchants[slug] = entry
}

// save writes the progress atomically so an interrupted run can resume from the
// last completed merchant.
func (p *progressFile) save(path string) error {
	p.mu.Lock()
	defer p.mu.Unlock()

	data, err := json.MarshalIndent(p, "", "  ")
	if err != nil {
		return fmt.Errorf("encode progress: %w", err)
	}
	data = append(data, '\n')

	if dir := filepath.Dir(path); dir != "" && dir != "." {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return fmt.Errorf("create progress directory: %w", err)
		}
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return fmt.Errorf("write %s: %w", tmp, err)
	}
	if err := os.Rename(tmp, path); err != nil {
		_ = os.Remove(tmp)
		return fmt.Errorf("replace %s: %w", path, err)
	}
	return nil
}
