package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"regexp"
	"strings"
	"time"
)

var (
	// errNoOffers marks pages that were fetched successfully but contain no
	// coupon offers, so they can be recorded as empty instead of retried every
	// run.
	errNoOffers = errors.New("no coupon offers found")
	// errBlocked marks an explicit Groupon/Cloudflare rejection. It aborts the
	// whole crawl run instead of falling back to a cached snapshot.
	errBlocked = errors.New("Groupon blocked the request (Access Restricted)")
	// errChallenge marks a Cloudflare interstitial that survived a cookie
	// refresh.
	errChallenge = errors.New("Cloudflare challenge did not clear")
	// errTimeout marks requests that exhausted their retries without a response.
	errTimeout = errors.New("request timed out")
	// errTransient marks retryable HTTP failures (429/5xx) that kept failing.
	errTransient = errors.New("transient HTTP error")
)

const (
	maxPageSize       = 8 << 20
	maxTransientTries = 2
	maxChallengeTries = 1
)

// userAgent is used for logo downloads (plain HTTP), not for Groupon pages.
const userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
	"(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

var titlePattern = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)

type crawler struct {
	timeout time.Duration
	session *cookieSession
	http    *tlsHTTPClient
	plain   *http.Client
}

func newCrawler(timeout time.Duration, session *cookieSession) (*crawler, error) {
	c := &crawler{timeout: timeout, session: session}
	if session != nil {
		client, err := newTLSHTTPClient(timeout)
		if err != nil {
			return nil, err
		}
		c.http = client
	} else {
		c.plain = &http.Client{Timeout: timeout}
	}
	return c, nil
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
	rawURL := "https://www.groupon.com/coupons/" + slug
	transient := 0
	challengeRefreshes := 0

	for {
		body, status, err := c.getOnce(rawURL)
		if err != nil {
			if transient < maxTransientTries {
				transient++
				time.Sleep(transientBackoff(transient))
				continue
			}
			if isTimeout(err) {
				return nil, fmt.Errorf("%w after %d attempts: %v", errTimeout, transient+1, err)
			}
			return nil, err
		}

		switch {
		case isChallengePage(body):
			if c.session == nil {
				return nil, fmt.Errorf("%w: challenge page and no browser session", errChallenge)
			}
			if challengeRefreshes >= maxChallengeTries {
				return nil, fmt.Errorf("%w after %d cookie refresh(es)", errChallenge, challengeRefreshes)
			}
			challengeRefreshes++
			log.Printf("CHALLENGE %-30s refreshing browser cookies", slug)
			if _, refreshErr := c.session.Refresh(rawURL); refreshErr != nil {
				return nil, fmt.Errorf("refresh cookies after challenge: %w", refreshErr)
			}
		case isAccessRestrictedPage(body) || status == http.StatusForbidden:
			return nil, fmt.Errorf("%w: HTTP %d %s", errBlocked, status, pageTitle(body))
		case status == http.StatusTooManyRequests || status >= 500:
			if transient < maxTransientTries {
				transient++
				time.Sleep(transientBackoff(transient))
				continue
			}
			return nil, fmt.Errorf("%w: HTTP %d", errTransient, status)
		case status != http.StatusOK:
			return nil, fmt.Errorf("HTTP %d", status)
		case !hasOfferPayload(body):
			return nil, fmt.Errorf("%w in live page", errNoOffers)
		default:
			return body, nil
		}
	}
}

func (c *crawler) getOnce(rawURL string) ([]byte, int, error) {
	if c.session != nil {
		cred, err := c.session.Get()
		if err != nil {
			return nil, 0, err
		}
		return c.http.Get(rawURL, cred)
	}
	return c.plainGet(rawURL)
}

func (c *crawler) plainGet(rawURL string) ([]byte, int, error) {
	req, err := http.NewRequest(http.MethodGet, rawURL, nil)
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("User-Agent", userAgent)
	req.Header.Set("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
	req.Header.Set("Accept-Language", "en-US,en;q=0.9")
	req.Header.Set("Cache-Control", "no-cache")

	resp, err := c.plain.Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(io.LimitReader(resp.Body, maxPageSize))
	if err != nil {
		return nil, resp.StatusCode, err
	}
	return body, resp.StatusCode, nil
}

func transientBackoff(attempt int) time.Duration {
	return time.Duration(attempt) * time.Second
}

func isTimeout(err error) bool {
	if errors.Is(err, context.DeadlineExceeded) {
		return true
	}
	var netErr net.Error
	return errors.As(err, &netErr) && netErr.Timeout()
}

func isChallengePage(body []byte) bool {
	text := string(body)
	for _, marker := range []string{
		"Just a moment",
		"Enable JavaScript and cookies to continue",
		"Verifying you are human",
		"Checking your browser before accessing",
		"Performing security verification",
		"cf-browser-verification",
	} {
		if strings.Contains(text, marker) {
			return true
		}
	}
	return false
}

func isAccessRestrictedPage(body []byte) bool {
	text := string(body)
	for _, marker := range []string{
		"Access Restricted",
		"Error 403",
		"Attention Required! | Cloudflare",
		"Sorry, you have been blocked",
	} {
		if strings.Contains(text, marker) {
			return true
		}
	}
	return false
}

func pageTitle(body []byte) string {
	title := firstMatch(titlePattern, body)
	if title == "" {
		return "security verification page"
	}
	return title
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
