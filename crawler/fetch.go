package main

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

const maxPageSize = 8 << 20

const userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
	"(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

var (
	snapshotTimestamp = regexp.MustCompile(`^\d{14}$`)
	titlePattern      = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)
	h1Pattern         = regexp.MustCompile(`(?is)<h1[^>]*>(.*?)</h1>`)
)

type crawler struct {
	client   *http.Client
	timeout  time.Duration
	liveOnly bool
	browser  *browserFetcher
}

func newCrawler(timeout time.Duration, liveOnly bool, browser *browserFetcher) *crawler {
	return &crawler{
		client:   &http.Client{Timeout: timeout},
		timeout:  timeout,
		liveOnly: liveOnly,
		browser:  browser,
	}
}

// Crawl downloads and parses one Groupon coupon page.
func (c *crawler) Crawl(slug string) (*Merchant, string, error) {
	body, source, err := c.fetch(slug)
	if err != nil {
		return nil, "", err
	}

	store, err := parseMerchant(slug, body)
	if err != nil {
		return nil, "", err
	}
	if len(store.Offers) == 0 {
		return nil, "", fmt.Errorf("no coupon offers found in %s", source)
	}
	return store, source, nil
}

func (c *crawler) fetch(slug string) ([]byte, string, error) {
	pageURL := "https://www.groupon.com/coupons/" + slug

	body, err := c.fetchLive(pageURL)
	if err == nil && !isBlockedPage(body) && hasOfferPayload(body) {
		return body, "live", nil
	}
	liveErr := err
	if liveErr == nil {
		if isBlockedPage(body) {
			log.Printf("%-18s live page blocked: title=%q h1=%q", slug, firstMatch(titlePattern, body), firstMatch(h1Pattern, body))
			liveErr = fmt.Errorf("live page was blocked")
		} else {
			log.Printf("%-18s live page had no offers: title=%q h1=%q", slug, firstMatch(titlePattern, body), firstMatch(h1Pattern, body))
			liveErr = fmt.Errorf("live page did not contain coupon offers")
		}
	}
	if c.liveOnly {
		return nil, "", fmt.Errorf("live fetch failed: %w", liveErr)
	}

	timestamp, err := c.latestSnapshot(slug)
	if err != nil {
		return nil, "", fmt.Errorf("live fetch failed (%v); archive lookup failed: %w", liveErr, err)
	}

	archiveURL := fmt.Sprintf("https://web.archive.org/web/%sid_/%s", timestamp, pageURL)
	body, err = c.get(archiveURL)
	if err != nil {
		return nil, "", fmt.Errorf("archive fetch failed: %w", err)
	}
	if isBlockedPage(body) || !hasOfferPayload(body) {
		return nil, "", fmt.Errorf("archive snapshot %s did not contain coupon offers", timestamp)
	}

	log.Printf("%-18s live Groupon fetch unavailable (%v); using Wayback snapshot %s", slug, liveErr, timestamp)
	return body, "archive " + timestamp, nil
}

func (c *crawler) fetchLive(rawURL string) ([]byte, error) {
	if c.browser != nil {
		return c.browser.Fetch(rawURL, c.timeout)
	}
	return c.get(rawURL)
}

func (c *crawler) get(rawURL string) ([]byte, error) {
	var lastErr error

	for attempt := 0; attempt < 2; attempt++ {
		if attempt > 0 {
			time.Sleep(time.Duration(attempt) * 2 * time.Second)
		}

		req, err := http.NewRequest(http.MethodGet, rawURL, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("User-Agent", userAgent)
		req.Header.Set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
		req.Header.Set("Accept-Language", "en-US,en;q=0.9")
		req.Header.Set("Cache-Control", "no-cache")

		resp, err := c.client.Do(req)
		if err != nil {
			lastErr = err
			continue
		}

		body, readErr := io.ReadAll(io.LimitReader(resp.Body, maxPageSize))
		_ = resp.Body.Close()
		if readErr != nil {
			lastErr = readErr
			continue
		}
		if resp.StatusCode != http.StatusOK {
			lastErr = fmt.Errorf("HTTP %d", resp.StatusCode)
			if resp.StatusCode == http.StatusTooManyRequests || resp.StatusCode >= 500 {
				continue
			}
			return nil, lastErr
		}
		return body, nil
	}

	return nil, lastErr
}

func (c *crawler) latestSnapshot(slug string) (string, error) {
	cdxURL := "https://web.archive.org/cdx/search/cdx?url=" +
		url.QueryEscape("www.groupon.com/coupons/"+slug) +
		"&output=json&filter=statuscode:200&filter=mimetype:text/html&limit=-1&fl=timestamp"

	body, err := c.get(cdxURL)
	if err != nil {
		return "", err
	}

	var rows [][]string
	if err := json.Unmarshal(body, &rows); err != nil {
		return "", fmt.Errorf("decode CDX response: %w", err)
	}
	for i := len(rows) - 1; i >= 0; i-- {
		if len(rows[i]) == 1 && snapshotTimestamp.MatchString(rows[i][0]) {
			return rows[i][0], nil
		}
	}
	return "", fmt.Errorf("no archived snapshot found")
}

func isBlockedPage(body []byte) bool {
	text := string(body)
	for _, marker := range []string{
		"Access Restricted",
		"Error 403",
		"Performing security verification",
		"Just a moment...",
	} {
		if strings.Contains(text, marker) {
			return true
		}
	}
	return false
}

func firstMatch(pattern *regexp.Regexp, body []byte) string {
	match := pattern.FindSubmatch(body)
	if match == nil {
		return ""
	}
	return cleanText(string(match[1]))
}

func hasOfferPayload(body []byte) bool {
	text := string(body)
	return strings.Contains(text, "coupon-offer-tile") ||
		strings.Contains(text, `"offerTitle"`) ||
		strings.Contains(text, `"coupons":[`) ||
		strings.Contains(text, "CouponActionButton") ||
		strings.Contains(text, `data-bhc="coupons:`)
}
