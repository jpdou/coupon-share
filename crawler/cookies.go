package main

import (
	"fmt"
	"log"
	"sync"
	"time"
)

// cookieSession owns the browser-exported Cookie jar. It refreshes the jar on a
// TTL (and immediately when a Cloudflare challenge is served), and collapses
// concurrent refreshes into a single browser navigation.
type cookieSession struct {
	browser *browserFetcher
	ttl     time.Duration
	timeout time.Duration

	mu       sync.Mutex
	creds    credentials
	fetched  time.Time
	inflight chan struct{}

	inflightErr error
	refreshes   int
}

func newCookieSession(browser *browserFetcher, ttl, timeout time.Duration) *cookieSession {
	return &cookieSession{browser: browser, ttl: ttl, timeout: timeout}
}

// Get returns the cached credentials, refreshing them first when they are older
// than the configured TTL.
func (s *cookieSession) Get() (credentials, error) {
	return s.get("", false)
}

// Refresh forces a cookie refresh. navURL is the page the browser should open
// to pick up a fresh challenge clearance; an empty value uses the Groupon home
// page.
func (s *cookieSession) Refresh(navURL string) (credentials, error) {
	return s.get(navURL, true)
}

func (s *cookieSession) get(navURL string, force bool) (credentials, error) {
	s.mu.Lock()
	if !force && s.freshLocked() {
		creds := s.creds
		s.mu.Unlock()
		return creds, nil
	}
	if s.inflight != nil {
		done := s.inflight
		s.mu.Unlock()
		<-done

		s.mu.Lock()
		creds, err := s.creds, s.inflightErr
		s.mu.Unlock()
		if err != nil {
			return credentials{}, err
		}
		return creds, nil
	}

	done := make(chan struct{})
	s.inflight = done
	s.mu.Unlock()

	start := time.Now()
	creds, count, err := s.browser.FetchSession(navURL, s.timeout)

	s.mu.Lock()
	if err == nil {
		s.creds = creds
		s.fetched = time.Now()
		s.refreshes++
	}
	s.inflightErr = err
	s.inflight = nil
	close(done)
	cached := s.creds
	s.mu.Unlock()

	if err != nil {
		return credentials{}, fmt.Errorf("refresh Groupon cookies: %w", err)
	}
	log.Printf("SESSION cookies refreshed: %d cookies in %s", count, time.Since(start).Round(time.Millisecond))
	return cached, nil
}

func (s *cookieSession) freshLocked() bool {
	if s.creds.cookieHeader == "" {
		return false
	}
	if s.ttl <= 0 {
		return false
	}
	return time.Since(s.fetched) < s.ttl
}

// Refreshes reports how many times the browser Cookie jar was exported.
func (s *cookieSession) Refreshes() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.refreshes
}
