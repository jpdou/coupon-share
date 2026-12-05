package main

import (
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"
)

// errNoOffers marks pages that were fetched successfully but contain no coupon
// offers, so they can be recorded as empty instead of retried every run.
var errNoOffers = errors.New("no coupon offers found")

// errBlocked marks requests rejected by Cloudflare/Groupon. It aborts the whole
// crawl run instead of falling back to a cached snapshot.
var errBlocked = errors.New("Groupon blocked the request (Cloudflare)")

const maxPageSize = 8 << 20

const userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
	"(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

var titlePattern = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)

type crawler struct {
	client  *http.Client
	timeout time.Duration
	browser *browserFetcher
}

func newCrawler(timeout time.Duration, browser *browserFetcher) *crawler {
	return &crawler{
		client:  &http.Client{Timeout: timeout},
		timeout: timeout,
		browser: browser,
	}
}

// Crawl downloads and parses one Groupon coupon page from the live site.
func (c *crawler) Crawl(slug string) (*Merchant, string, error) {
	body, err := c.fetch(slug)
	if err != nil {
		return nil, "", err
	}

	store, err := parseMerchant(slug, body)
	if err != nil {
		return nil, "", err
	}
	if len(store.Offers) == 0 {
		return nil, "", fmt.Errorf("%w in live page", errNoOffers)
	}
	return store, "live", nil
}

func (c *crawler) fetch(slug string) ([]byte, error) {
	body, err := c.fetchLive("https://www.groupon.com/coupons/" + slug)
	if err != nil {
		return nil, err
	}

	if isBlockedPage(body) {
		title := firstMatch(titlePattern, body)
		if title == "" {
			title = "security verification page"
		}
		return nil, fmt.Errorf("%w: %s", errBlocked, title)
	}
	if !hasOfferPayload(body) {
		return nil, fmt.Errorf("%w in live page", errNoOffers)
	}
	return body, nil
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
		if resp.StatusCode == http.StatusForbidden {
			return nil, fmt.Errorf("%w: HTTP 403", errBlocked)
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

func isBlockedPage(body []byte) bool {
	text := string(body)
	for _, marker := range []string{
		"Access Restricted",
		"Error 403",
		"Performing security verification",
		"Just a moment",
		"Attention Required! | Cloudflare",
		"cf-browser-verification",
		"Enable JavaScript and cookies to continue",
		"Verifying you are human",
		"Checking your browser before accessing",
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
