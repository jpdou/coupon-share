package main

import (
	_ "embed"
	"flag"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"
)

//go:embed seeds.txt
var seedList string

func main() {
	log.SetFlags(0)

	merchants := flag.String("merchants", "", "comma-separated Groupon coupon slugs or URLs (default: seeds.txt)")
	outDir := flag.String("out", defaultOutDir(), "directory for one <slug>.json file per merchant")
	liveOnly := flag.Bool("live-only", false, "fail instead of falling back to the Wayback Machine")
	timeout := flag.Duration("timeout", 45*time.Second, "timeout per browser/HTTP request")
	delay := flag.Duration("delay", 1500*time.Millisecond, "pause between merchants")
	headless := flag.Bool("headless", false, "run Chrome headless (a visible window is more reliable against Groupon's bot check)")
	chromePath := flag.String("chrome", "", "path to Chrome/Edge executable (default: auto-detect, or CHROME_PATH)")
	noBrowser := flag.Bool("no-browser", false, "use plain HTTP instead of driving Chrome")
	flag.Parse()

	slugs, err := resolveSlugs(*merchants)
	if err != nil {
		log.Fatal(err)
	}
	if err := os.MkdirAll(*outDir, 0o755); err != nil {
		log.Fatalf("create output directory: %v", err)
	}

	var browser *browserFetcher
	if *noBrowser {
		log.Printf("browser disabled; using HTTP fetches")
	} else {
		path := detectChrome(*chromePath)
		fetcher, err := newBrowserFetcher(*timeout, *headless, path)
		if err != nil {
			log.Printf("Chrome unavailable (%v); falling back to HTTP fetches", err)
		} else {
			if path == "" {
				path = "auto-detected Chrome"
			}
			log.Printf("using browser: %s", path)
			browser = fetcher
		}
	}

	crawler := newCrawler(*timeout, *liveOnly, browser)
	failed := 0
	for i, slug := range slugs {
		if i > 0 && *delay > 0 {
			time.Sleep(*delay)
		}

		store, source, err := crawler.Crawl(slug)
		if err != nil {
			log.Printf("FAIL %-18s %v", slug, err)
			failed++
			continue
		}

		path := filepath.Join(*outDir, store.Slug+".json")
		if err := writeJSON(path, store); err != nil {
			log.Printf("FAIL %-18s %v", slug, err)
			failed++
			continue
		}
		log.Printf("OK   %-18s %2d offers  %-18s -> %s", slug, len(store.Offers), source, path)
	}

	browser.Close()

	if failed > 0 {
		log.Printf("%d of %d merchants failed", failed, len(slugs))
		os.Exit(1)
	}
}

func defaultOutDir() string {
	if wd, err := os.Getwd(); err == nil && strings.EqualFold(filepath.Base(wd), "crawler") {
		return filepath.Join("..", "data", "merchants")
	}
	return filepath.Join("data", "merchants")
}

func resolveSlugs(raw string) ([]string, error) {
	items := strings.Split(seedList, "\n")
	if strings.TrimSpace(raw) != "" {
		items = strings.FieldsFunc(raw, func(r rune) bool {
			return r == ',' || r == '\n' || r == '\r'
		})
	}

	seen := make(map[string]bool)
	slugs := make([]string, 0, len(items))
	for _, item := range items {
		item = strings.TrimSpace(item)
		if item == "" || strings.HasPrefix(item, "#") {
			continue
		}
		slug := normalizeSlug(item)
		if slug == "" || seen[slug] {
			continue
		}
		seen[slug] = true
		slugs = append(slugs, slug)
	}

	if len(slugs) == 0 {
		return nil, fmt.Errorf("no merchant slugs provided")
	}
	return slugs, nil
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
