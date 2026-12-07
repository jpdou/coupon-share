package main

import (
	"errors"
	"flag"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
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
	timeout := flag.Duration("timeout", 45*time.Second, "timeout per browser/HTTP request")
	delay := flag.Duration("delay", 1500*time.Millisecond, "pause between page requests to rate-limit the crawl")
	headless := flag.Bool("headless", false, "run Chrome headless (a visible window is more reliable against Groupon's bot check)")
	chromePath := flag.String("chrome", "", "path to Chrome/Edge executable (default: auto-detect, or CHROME_PATH)")
	noBrowser := flag.Bool("no-browser", false, "use plain HTTP instead of driving Chrome (Groupon will likely return 403)")
	discoverHTML := flag.String("discover-html", "", "parse a saved Groupon all-brands HTML file, write the merchant queue, and exit")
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

	progress, err := loadProgress(*progressPath)
	if err != nil {
		log.Fatal(err)
	}
	if err := os.MkdirAll(*outDir, 0o755); err != nil {
		log.Fatalf("create output directory: %v", err)
	}

	source := *queuePath
	if strings.TrimSpace(*brand) != "" {
		source = "-brand"
	}
	log.Printf("source: %s (%d merchants)  progress: %s", source, len(slugs), *progressPath)

	var browser *browserFetcher
	if *noBrowser {
		log.Printf("browser disabled; using HTTP fetches")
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
	}

	crawler := newCrawler(*timeout, browser)
	logoClient := &http.Client{Timeout: *timeout}

	var done, empty, failed, skipped, pending, processed int
	for _, slug := range slugs {
		outPath := filepath.Join(*outDir, slug+".json")
		if !*force {
			if progress.settled(slug) {
				skipped++
				continue
			}
			if _, statErr := os.Stat(outPath); statErr == nil {
				skipped++
				continue
			}
		}
		if *limit > 0 && processed >= *limit {
			pending++
			continue
		}
		if processed > 0 && *delay > 0 {
			time.Sleep(*delay)
		}
		processed++

		store, fetchedFrom, err := crawler.Crawl(slug)
		if errors.Is(err, errBlocked) {
			log.Printf("ABORT %-32s %v", slug, err)
			log.Printf("Cloudflare blocked Groupon for merchant %q; stopping this run. Finished progress and output files were kept.", slug)
			browser.Close()
			os.Exit(1)
		}
		if err == nil {
			if store.Logo.SourceURL != "" {
				logoPath, logoErr := downloadLogo(logoClient, store.Logo.SourceURL, slug, *logoDir)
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
		switch {
		case err == nil:
			if writeErr := writeJSON(outPath, store); writeErr != nil {
				log.Printf("FAIL  %-32s %v", slug, writeErr)
				progress.record(slug, statusFailed, 0, fetchedFrom, writeErr)
				failed++
			} else {
				log.Printf("OK    %-32s %2d offers  %-18s -> %s", slug, len(store.Offers), fetchedFrom, outPath)
				progress.record(slug, statusDone, len(store.Offers), fetchedFrom, nil)
				done++
			}
		case errors.Is(err, errNoOffers):
			log.Printf("EMPTY %-32s %v", slug, err)
			progress.record(slug, statusEmpty, 0, "", err)
			empty++
		default:
			log.Printf("FAIL  %-32s %v", slug, err)
			progress.record(slug, statusFailed, 0, "", err)
			failed++
		}

		if saveErr := progress.save(*progressPath); saveErr != nil {
			browser.Close()
			log.Fatalf("save progress: %v", saveErr)
		}
	}

	browser.Close()

	log.Printf("summary: done=%d empty=%d failed=%d skipped=%d pending=%d", done, empty, failed, skipped, pending)
	if failed > 0 {
		log.Printf("%d merchant(s) failed; failed merchants are retried on the next run", failed)
		os.Exit(1)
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
