package main

import (
	"context"
	"errors"
	"log"
	"sort"
	"sync"
	"sync/atomic"
	"time"
)

const maxStressSlugs = 10

type stressStats struct {
	mu sync.Mutex

	attempts  int
	ok        int
	empty     int
	challenge int
	blocked   int
	timeout   int
	httpError int
	other     int
	latencies []time.Duration
}

func (s *stressStats) record(kind string, elapsed time.Duration) {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.attempts++
	s.latencies = append(s.latencies, elapsed)
	switch kind {
	case "ok":
		s.ok++
	case "empty":
		s.empty++
	case "challenge":
		s.challenge++
	case "blocked":
		s.blocked++
	case "timeout":
		s.timeout++
	case "http":
		s.httpError++
	default:
		s.other++
	}
}

// runStress exercises the fetch pipeline against a fixed set of slugs and
// reports success rate, latency percentiles, cookie refreshes, and blocked
// responses. It never writes merchant output or progress.
func runStress(c *crawler, session *cookieSession, slugs []string, concurrency int, delay, duration time.Duration) int {
	if len(slugs) == 0 {
		log.Printf("stress: no merchant slugs available")
		return 1
	}
	if concurrency < 1 {
		concurrency = 1
	}
	if duration <= 0 {
		duration = 30 * time.Minute
	}

	tested := slugs
	if len(tested) > maxStressSlugs {
		tested = tested[:maxStressSlugs]
	}
	log.Printf("stress: %d slugs, concurrency=%d, delay=%s, duration=%s", len(tested), concurrency, delay, duration)
	for _, slug := range tested {
		log.Printf("stress slug: %s", slug)
	}

	ctx, cancel := context.WithTimeout(context.Background(), duration)
	defer cancel()
	started := time.Now()

	limiter := newIntervalLimiter(delay)
	stats := &stressStats{}
	var counter atomic.Uint64
	var wg sync.WaitGroup

	wg.Add(concurrency)
	for i := 0; i < concurrency; i++ {
		go func() {
			defer wg.Done()
			consecutiveBlocked := 0
			for ctx.Err() == nil {
				index := int(counter.Add(1)-1) % len(tested)
				slug := tested[index]
				if !limiter.wait(ctx) {
					return
				}

				start := time.Now()
				store, _, err := c.Crawl(slug)
				elapsed := time.Since(start)

				kind := "other"
				if err == nil {
					kind = "ok"
					consecutiveBlocked = 0
					log.Printf("OK    %-32s %6dms offers=%d", slug, elapsed.Milliseconds(), len(store.Offers))
				} else {
					switch {
					case errors.Is(err, errNoOffers):
						kind = "empty"
						consecutiveBlocked = 0
					case errors.Is(err, errBlocked):
						kind = "blocked"
						consecutiveBlocked++
					case errors.Is(err, errChallenge):
						kind = "challenge"
						consecutiveBlocked = 0
					case errors.Is(err, errTimeout):
						kind = "timeout"
						consecutiveBlocked = 0
					case errors.Is(err, errTransient):
						kind = "http"
						consecutiveBlocked = 0
					default:
						consecutiveBlocked = 0
					}
					log.Printf("%-5s %-32s %6dms %v", kind, slug, elapsed.Milliseconds(), err)
				}
				stats.record(kind, elapsed)

				if kind == "blocked" && consecutiveBlocked >= 10 {
					log.Printf("stress: 10 consecutive Access Restricted responses; stopping early")
					cancel()
					return
				}
			}
		}()
	}
	wg.Wait()

	stats.report(session, concurrency, time.Since(started).Round(time.Second))
	return 0
}

func (s *stressStats) report(session *cookieSession, concurrency int, duration time.Duration) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.attempts == 0 {
		log.Printf("stress summary: no requests completed in %s", duration)
		return
	}

	sort.Slice(s.latencies, func(i, j int) bool { return s.latencies[i] < s.latencies[j] })
	successRate := float64(s.ok) / float64(s.attempts) * 100
	p50 := percentile(s.latencies, 0.50)
	p95 := percentile(s.latencies, 0.95)
	p99 := percentile(s.latencies, 0.99)

	log.Printf("stress summary: attempts=%d duration=%s concurrency=%d", s.attempts, duration, concurrency)
	log.Printf("  ok=%d (%.1f%%) empty=%d challenge=%d blocked=%d timeout=%d http=%d other=%d",
		s.ok, successRate, s.empty, s.challenge, s.blocked, s.timeout, s.httpError, s.other)
	log.Printf("  latency: p50=%s p95=%s p99=%s max=%s",
		p50.Round(time.Millisecond), p95.Round(time.Millisecond), p99.Round(time.Millisecond),
		s.latencies[len(s.latencies)-1].Round(time.Millisecond))

	refreshes := 0
	if session != nil {
		refreshes = session.Refreshes()
	}
	log.Printf("  cookie refreshes=%d  interruptions(blocked)=%d", refreshes, s.blocked)

	suggestion := concurrency
	switch {
	case successRate >= 99 && p95 < 1500*time.Millisecond:
		suggestion = concurrency
	case successRate >= 95:
		suggestion = max(2, concurrency/2)
	default:
		suggestion = 2
	}
	log.Printf("  suggestion: -concurrency=%d (success %.1f%%, p95 %s)", suggestion, successRate, p95.Round(time.Millisecond))
}

func percentile(sorted []time.Duration, p float64) time.Duration {
	if len(sorted) == 0 {
		return 0
	}
	index := int(float64(len(sorted)-1) * p)
	return sorted[index]
}
