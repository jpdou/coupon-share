package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

func main() {
	log.SetFlags(0)

	outDir := flag.String("out", defaultOutDir(), "directory for one <slug>.json file per merchant")
	logoDir := flag.String("logo-dir", defaultLogoDir(), "directory for downloaded merchant logos (served from /logos)")
	queuePath := flag.String("queue", defaultQueuePath(), "merchant queue file consumed by default (one slug per line)")
	brand := flag.String("brand", "", "comma-separated merchant slugs or Groupon coupon URLs to crawl instead of the queue")
	limit := flag.Int("limit", 0, "maximum number of pending merchants to crawl this run (0 = all pending)")
	progressPath := flag.String("progress", "", "resume progress file (default: crawl-progress.json next to the output directory)")
	force := flag.Bool("force", false, "re-crawl merchants already marked done/empty or with an existing output file")
	timeout := flag.Duration("timeout", 45*time.Second, "timeout per HTTP request")
	delay := flag.Duration("delay", 1500*time.Millisecond, "minimum interval between request starts across all workers")
	concurrency := flag.Int("concurrency", 6, "number of concurrent page fetches")
	cookieTTL := flag.Duration("cookie-ttl", 22*time.Minute, "refresh the browser Cookie jar at most this often (0 refreshes every request)")
	headless := flag.Bool("headless", false, "run Chrome headless (a visible window is more reliable against Groupon's bot check)")
	chromePath := flag.String("chrome", "", "path to Chrome/Edge executable (default: auto-detect, or CHROME_PATH)")
	noBrowser := flag.Bool("no-browser", false, "use plain HTTP without browser cookies instead of the browser + TLS client pipeline")
	discoverHTML := flag.String("discover-html", "", "parse a saved Groupon all-brands HTML file, write the merchant queue, and exit")
	stress := flag.Bool("stress", false, "run a timed load test against a fixed set of merchants; writes no output or progress")
	stressDuration := flag.Duration("stress-duration", 30*time.Minute, "load test duration (with -stress)")
	flag.Parse()

	if *discoverHTML != "" {
		data, err := os.ReadFile(*discoverHTML)
		if err != nil {
			log.Fatalf("read %s: %v", *discoverHTML, err)
		}
		slugs, err := extractCouponSlugs(data)
		if err != nil {
			log.Fatal(err)
		}
		if len(slugs) == 0 {
			log.Fatalf("no merchant coupon links found in %s", *discoverHTML)
		}
		if err := writeSlugQueue(*queuePath, slugs); err != nil {
			log.Fatal(err)
		}
		log.Printf("discovered %d merchant slugs -> %s", len(slugs), *queuePath)
		for i, slug := range slugs {
			if i == 10 {
				log.Printf("  ... and %d more", len(slugs)-i)
				break
			}
			log.Printf("  %s", slug)
		}
		return
	}

	if *progressPath == "" {
		*progressPath = filepath.Join(filepath.Dir(*outDir), "crawl-progress.json")
	}
	if *concurrency < 1 {
		*concurrency = 1
	}

	var (
		slugs []string
		err   error
	)
	if strings.TrimSpace(*brand) != "" {
		slugs, err = parseBrandList(*brand)
	} else {
		slugs, err = readSlugQueue(*queuePath)
	}
	if err != nil {
		log.Fatal(err)
	}

	source := *queuePath
	if strings.TrimSpace(*brand) != "" {
		source = "-brand"
	}
	log.Printf("source: %s (%d merchants)  progress: %s", source, len(slugs), *progressPath)

	var (
		browser *browserFetcher
		session *cookieSession
	)
	if *noBrowser {
		log.Printf("browser disabled; using plain HTTP (Groupon usually rejects this)")
	} else {
		path := detectChrome(*chromePath)
		fetcher, err := newBrowserFetcher(*timeout, *headless, path)
		if err != nil {
			log.Fatalf("Chrome unavailable: %v (install Chrome/Edge, pass -chrome, or use -no-browser explicitly)", err)
		}
		if path == "" {
			path = "auto-detected Chrome"
		}
		log.Printf("using browser: %s", path)
		browser = fetcher
		session = newCookieSession(fetcher, *cookieTTL, *timeout)
	}

	crawler, err := newCrawler(*timeout, session)
	if err != nil {
		if browser != nil {
			browser.Close()
		}
		log.Fatal(err)
	}

	if session != nil {
		if _, err := session.Get(); err != nil {
			browser.Close()
			log.Fatalf("obtain Groupon cookies: %v", err)
		}
	}

	if *stress {
		code := runStress(crawler, session, slugs, *concurrency, *delay, *stressDuration)
		if browser != nil {
			browser.Close()
		}
		os.Exit(code)
	}

	progress, err := loadProgress(*progressPath)
	if err != nil {
		if browser != nil {
			browser.Close()
		}
		log.Fatal(err)
	}
	if err := os.MkdirAll(*outDir, 0o755); err != nil {
		if browser != nil {
			browser.Close()
		}
		log.Fatalf("create output directory: %v", err)
	}

	code := runCrawl(crawlRun{
		crawler:      crawler,
		slugs:        slugs,
		outDir:       *outDir,
		logoDir:      *logoDir,
		progressPath: *progressPath,
		progress:     progress,
		force:        *force,
		limit:        *limit,
		concurrency:  *concurrency,
		delay:        *delay,
		timeout:      *timeout,
	})
	if browser != nil {
		browser.Close()
	}
	os.Exit(code)
}

type crawlRun struct {
	crawler      *crawler
	slugs        []string
	outDir       string
	logoDir      string
	progressPath string
	progress     *progressFile
	force        bool
	limit        int
	concurrency  int
	delay        time.Duration
	timeout      time.Duration
}

func runCrawl(cfg crawlRun) int {
	var tasks []string
	skipped, pending := 0, 0
	for _, slug := range cfg.slugs {
		outPath := filepath.Join(cfg.outDir, slug+".json")
		if !cfg.force {
			if cfg.progress.settled(slug) {
				skipped++
				continue
			}
			if _, err := os.Stat(outPath); err == nil {
				skipped++
				continue
			}
		}
		if cfg.limit > 0 && len(tasks) >= cfg.limit {
			pending++
			continue
		}
		tasks = append(tasks, slug)
	}
	log.Printf("%d merchant(s) to crawl (skipped=%d pending=%d)", len(tasks), skipped, pending)

	workers := cfg.concurrency
	if workers > len(tasks) {
		workers = len(tasks)
	}
	if workers < 1 {
		workers = 1
	}

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	limiter := newIntervalLimiter(cfg.delay)
	logoClient := &http.Client{Timeout: cfg.timeout}
	jobs := make(chan string)

	var wg sync.WaitGroup
	var (
		mu          sync.Mutex
		done        int
		empty       int
		failed      int
		blocked     int
		blockedSlug string
		saveErr     error
	)

	worker := func() {
		defer wg.Done()
		for {
			select {
			case <-ctx.Done():
				return
			case slug, ok := <-jobs:
				if !ok {
					return
				}
				if !limiter.wait(ctx) {
					return
				}

				store, fetchedFrom, err := cfg.crawler.Crawl(slug)
				if errors.Is(err, errBlocked) {
					log.Printf("ABORT %-32s %v", slug, err)
					mu.Lock()
					blocked++
					blockedSlug = slug
					mu.Unlock()
					cancel()
					continue
				}

				if err == nil {
					if logoPath, ok := existingLogo(cfg.logoDir, slug); ok {
						store.Logo.ImageURL = logoPath
						log.Printf("LOGO  %-32s reusing %s", slug, logoPath)
					} else if store.Logo.SourceURL != "" {
						logoPath, logoErr := downloadLogo(logoClient, store.Logo.SourceURL, slug, cfg.logoDir)
						if logoErr != nil {
							log.Printf("LOGO  %-32s download failed: %v", slug, logoErr)
						} else {
							store.Logo.ImageURL = logoPath
							log.Printf("LOGO  %-32s %s", slug, logoPath)
						}
					} else {
						log.Printf("LOGO  %-32s not found; keeping text/bg fallback", slug)
					}
				}

				outPath := filepath.Join(cfg.outDir, slug+".json")
				switch {
				case err == nil:
					if writeErr := writeJSON(outPath, store); writeErr != nil {
						log.Printf("FAIL  %-32s %v", slug, writeErr)
						cfg.progress.record(slug, statusFailed, 0, fetchedFrom, writeErr)
						mu.Lock()
						failed++
						mu.Unlock()
					} else {
						log.Printf("OK    %-32s %2d offers  %-18s -> %s", slug, len(store.Offers), fetchedFrom, outPath)
						cfg.progress.record(slug, statusDone, len(store.Offers), fetchedFrom, nil)
						mu.Lock()
						done++
						mu.Unlock()
					}
				case errors.Is(err, errNoOffers):
					log.Printf("EMPTY %-32s %v", slug, err)
					cfg.progress.record(slug, statusEmpty, 0, "", err)
					mu.Lock()
					empty++
					mu.Unlock()
				default:
					log.Printf("FAIL  %-32s %v", slug, err)
					cfg.progress.record(slug, statusFailed, 0, "", err)
					mu.Lock()
					failed++
					mu.Unlock()
				}

				if err := cfg.progress.save(cfg.progressPath); err != nil {
					log.Printf("SAVE  progress failed: %v", err)
					mu.Lock()
					saveErr = err
					mu.Unlock()
					cancel()
					return
				}
			}
		}
	}

	wg.Add(workers)
	for i := 0; i < workers; i++ {
		go worker()
	}

	go func() {
		defer close(jobs)
		for _, slug := range tasks {
			select {
			case jobs <- slug:
			case <-ctx.Done():
				return
			}
		}
	}()

	wg.Wait()

	mu.Lock()
	blockedCount, stoppedSlug, saveFailure := blocked, blockedSlug, saveErr
	mu.Unlock()

	log.Printf("summary: done=%d empty=%d failed=%d blocked=%d skipped=%d pending=%d",
		done, empty, failed, blockedCount, skipped, pending)
	if saveFailure != nil {
		log.Printf("stopped: could not save progress: %v", saveFailure)
		return 1
	}
	if blockedCount > 0 {
		log.Printf("Cloudflare returned Access Restricted for merchant %q; stopping this run. Finished progress and output files were kept.", stoppedSlug)
		return 1
	}
	if failed > 0 {
		log.Printf("%d merchant(s) failed; failed merchants are retried on the next run", failed)
		return 1
	}
	return 0
}

// intervalLimiter paces request starts globally. Workers reserve the next slot
// under a mutex and sleep until it is due.
type intervalLimiter struct {
	mu       sync.Mutex
	next     time.Time
	interval time.Duration
}

func newIntervalLimiter(interval time.Duration) *intervalLimiter {
	return &intervalLimiter{interval: interval}
}

func (l *intervalLimiter) wait(ctx context.Context) bool {
	if l.interval <= 0 {
		return true
	}

	l.mu.Lock()
	now := time.Now()
	if l.next.Before(now) {
		l.next = now
	}
	wait := l.next.Sub(now)
	l.next = l.next.Add(l.interval)
	l.mu.Unlock()

	if wait <= 0 {
		return true
	}
	timer := time.NewTimer(wait)
	defer timer.Stop()
	select {
	case <-timer.C:
		return true
	case <-ctx.Done():
		return false
	}
}

func defaultOutDir() string {
	if wd, err := os.Getwd(); err == nil && strings.EqualFold(filepath.Base(wd), "crawler") {
		return filepath.Join("..", "data", "merchants")
	}
	return filepath.Join("data", "merchants")
}

func defaultQueuePath() string {
	if wd, err := os.Getwd(); err == nil && strings.EqualFold(filepath.Base(wd), "crawler") {
		return "brands.txt"
	}
	return filepath.Join("crawler", "brands.txt")
}

func defaultLogoDir() string {
	if wd, err := os.Getwd(); err == nil && strings.EqualFold(filepath.Base(wd), "crawler") {
		return filepath.Join("..", "public", "logos")
	}
	return filepath.Join("public", "logos")
}

func normalizeSlug(raw string) string {
	slug := strings.TrimSpace(raw)
	if i := strings.Index(strings.ToLower(slug), "/coupons/"); i >= 0 {
		slug = slug[i+len("/coupons/"):]
	}
	if i := strings.IndexAny(slug, "?#"); i >= 0 {
		slug = slug[:i]
	}
	return slugify(strings.Trim(slug, "/"))
}

func slugify(value string) string {
	var b strings.Builder
	lastDash := false
	for _, r := range strings.ToLower(value) {
		switch {
		case r >= 'a' && r <= 'z', r >= '0' && r <= '9':
			b.WriteRune(r)
			lastDash = false
		case !lastDash && b.Len() > 0:
			b.WriteByte('-')
			lastDash = true
		}
	}
	return strings.Trim(b.String(), "-")
}
