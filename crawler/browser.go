package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/chromedp/cdproto/cdp"
	"github.com/chromedp/cdproto/emulation"
	"github.com/chromedp/cdproto/network"
	"github.com/chromedp/cdproto/page"
	"github.com/chromedp/chromedp"
)

// browserFetcher drives a real Chrome instance. Its only job is exporting the
// browser's Cookie jar (and matching client hints); page fetches themselves go
// through tlsHTTPClient with Chrome's TLS fingerprint.
type browserFetcher struct {
	browserCtx    context.Context
	browserCancel context.CancelFunc
	allocCancel   context.CancelFunc
	userAgent     string
	headless      bool
	execPath      string
}

func newBrowserFetcher(timeout time.Duration, headless bool, execPath string) (*browserFetcher, error) {
	profileDir := filepath.Join(os.TempDir(), "coupon-crawler-chrome-profile")
	if err := os.MkdirAll(profileDir, 0o700); err != nil {
		return nil, fmt.Errorf("create Chrome profile: %w", err)
	}

	// Deliberately avoid chromedp's default flags (--enable-automation,
	// --disable-dev-shm-usage, --disable-gpu, ...). They make Chrome look like a
	// bot to Cloudflare, which serves Groupon behind a "Just a moment..." page.
	opts := []chromedp.ExecAllocatorOption{
		chromedp.UserDataDir(profileDir),
		chromedp.NoFirstRun,
		chromedp.NoDefaultBrowserCheck,
		chromedp.Flag("window-size", "1440,900"),
		chromedp.Flag("lang", "en-US"),
		chromedp.Flag("disable-blink-features", "AutomationControlled"),
	}
	if headless {
		opts = append(opts, chromedp.Flag("headless", "new"))
	} else {
		opts = append(opts, chromedp.VisibleWindow)
	}
	if execPath != "" {
		opts = append(opts, chromedp.ExecPath(execPath))
	}

	allocCtx, allocCancel := chromedp.NewExecAllocator(context.Background(), opts...)
	browserCtx, browserCancel := chromedp.NewContext(allocCtx)

	// Start the browser lazily. If it takes too long, cancel the allocator.
	startTimer := time.AfterFunc(timeout, allocCancel)
	if err := chromedp.Do(browserCtx); err != nil {
		startTimer.Stop()
		browserCancel()
		allocCancel()
		return nil, fmt.Errorf("start Chrome: %w", err)
	}
	startTimer.Stop()

	probeCtx, probeCancel := chromedp.NewContext(browserCtx)
	userAgent, err := chromedp.Run(probeCtx, chromedp.Evaluate[string](`navigator.userAgent`))
	probeCancel()
	if err != nil {
		browserCancel()
		allocCancel()
		return nil, fmt.Errorf("read Chrome user agent: %w", err)
	}

	return &browserFetcher{
		browserCtx:    browserCtx,
		browserCancel: browserCancel,
		allocCancel:   allocCancel,
		userAgent:     strings.ReplaceAll(userAgent, "HeadlessChrome", "Chrome"),
		headless:      headless,
		execPath:      execPath,
	}, nil
}

type browserUA struct {
	UserAgent string `json:"ua"`
	Brands    string `json:"brands"`
	Mobile    bool   `json:"mobile"`
	Platform  string `json:"platform"`
}

const userAgentDataScript = `(() => {
	const data = navigator.userAgentData || {};
	const brands = (data.brands || [])
		.map((item) => '"' + item.brand + '";v="' + item.version + '"')
		.join(', ');
	return {
		ua: navigator.userAgent || '',
		brands,
		mobile: !!data.mobile,
		platform: data.platform || ''
	};
})()`

// FetchSession opens navURL in Chrome, waits for any Cloudflare interstitial to
// clear, then exports the full Cookie jar for groupon.com together with the
// browser's User-Agent and client hints.
func (b *browserFetcher) FetchSession(navURL string, timeout time.Duration) (credentials, int, error) {
	if navURL == "" {
		navURL = "https://www.groupon.com/"
	}

	tabCtx, tabCancel := chromedp.NewContext(b.browserCtx)
	defer tabCancel()

	ctx, cancel := context.WithTimeout(tabCtx, timeout)
	defer cancel()

	if err := chromedp.Do(ctx,
		b.prepareAction(),
		chromedp.Navigate(navURL),
		chromedp.WaitReady(chromedp.CSS("body")),
	); err != nil {
		return credentials{}, 0, err
	}

	// Cloudflare's interstitial replaces the page after the JS check passes.
	// Poll until the challenge title is gone, then give cookies a moment to
	// settle before exporting them.
	deadline := time.Now().Add(25 * time.Second)
	for {
		challenged, err := chromedp.Run(ctx, chromedp.Evaluate[bool](`(() => {
			const title = document.title || '';
			const text = document.body ? document.body.innerText : '';
			return title.includes('Just a moment') ||
				text.includes('Checking your browser') ||
				text.includes('Verifying you are human');
		})()`))
		if err != nil {
			return credentials{}, 0, err
		}
		if !challenged {
			break
		}
		if time.Now().After(deadline) {
			return credentials{}, 0, errors.New("Cloudflare challenge did not clear in the browser")
		}
		if err := chromedp.Do(ctx, chromedp.Sleep(time.Second)); err != nil {
			return credentials{}, 0, err
		}
	}
	_ = chromedp.Do(ctx, chromedp.Sleep(800*time.Millisecond))

	var cookies []*network.Cookie
	if err := chromedp.Do(ctx, chromedp.Func(func(ctx context.Context, target *chromedp.Target) error {
		result, err := cdp.Call(ctx, target, network.GetCookies, network.GetCookiesParams{
			URLs: []string{
				"https://www.groupon.com/",
				"https://www.groupon.com/coupons/",
				navURL,
			},
		})
		if err != nil {
			return err
		}
		cookies = result.Cookies
		return nil
	})); err != nil {
		return credentials{}, 0, fmt.Errorf("export browser cookies: %w", err)
	}

	header, count := buildCookieHeader(cookies)
	if count == 0 {
		return credentials{}, 0, errors.New("browser returned no groupon.com cookies")
	}

	info := browserUA{UserAgent: b.userAgent, Platform: "Windows"}
	if ua, err := chromedp.Run(ctx, chromedp.Evaluate[browserUA](userAgentDataScript)); err == nil {
		if ua.UserAgent != "" {
			info.UserAgent = ua.UserAgent
		}
		if ua.Brands != "" {
			info.Brands = ua.Brands
		}
		if ua.Platform != "" {
			info.Platform = ua.Platform
		}
		info.Mobile = ua.Mobile
	}
	if info.Brands == "" {
		info.Brands = defaultSecCHUA(info.UserAgent)
	}

	return credentials{
		cookieHeader: header,
		userAgent:    info.UserAgent,
		brands:       info.Brands,
		mobile:       info.Mobile,
		platform:     info.Platform,
	}, count, nil
}

func buildCookieHeader(cookies []*network.Cookie) (string, int) {
	seen := make(map[string]bool, len(cookies))
	parts := make([]string, 0, len(cookies))
	for _, cookie := range cookies {
		if cookie == nil || cookie.Name == "" || seen[cookie.Name] {
			continue
		}
		seen[cookie.Name] = true
		parts = append(parts, cookie.Name+"="+cookie.Value)
	}
	return strings.Join(parts, "; "), len(parts)
}

var chromeMajorPattern = regexp.MustCompile(`Chrome/(\d+)`)

func defaultSecCHUA(userAgent string) string {
	major := "131"
	if match := chromeMajorPattern.FindStringSubmatch(userAgent); match != nil {
		major = match[1]
	}
	return fmt.Sprintf(`"Google Chrome";v="%s", "Chromium";v="%s", "Not A(Brand";v="24"`, major, major)
}

func (b *browserFetcher) prepareAction() chromedp.Action[chromedp.Void] {
	return chromedp.Func(func(ctx context.Context, target *chromedp.Target) error {
		if _, err := cdp.Call(ctx, target, page.AddScriptToEvaluateOnNewDocument, page.AddScriptToEvaluateOnNewDocumentParams{
			Source: `Object.defineProperty(navigator, 'webdriver', {get: () => undefined});`,
		}); err != nil {
			return err
		}
		if b.headless {
			_, err := cdp.Call(ctx, target, emulation.SetUserAgentOverride, emulation.SetUserAgentOverrideParams{
				UserAgent:      b.userAgent,
				AcceptLanguage: "en-US,en;q=0.9",
			})
			return err
		}
		return nil
	})
}

func (b *browserFetcher) Close() {
	if b == nil {
		return
	}
	if b.browserCancel != nil {
		b.browserCancel()
	}
	if b.allocCancel != nil {
		b.allocCancel()
	}
}

func detectChrome(explicit string) string {
	if explicit != "" {
		return explicit
	}
	if path := os.Getenv("CHROME_PATH"); path != "" {
		return path
	}

	var candidates []string
	add := func(base, rel string) {
		if base != "" {
			candidates = append(candidates, filepath.Join(base, rel))
		}
	}
	add(os.Getenv("ProgramFiles"), `Google\Chrome\Application\chrome.exe`)
	add(os.Getenv("ProgramFiles(x86)"), `Google\Chrome\Application\chrome.exe`)
	add(os.Getenv("LOCALAPPDATA"), `Google\Chrome\Application\chrome.exe`)
	add(os.Getenv("ProgramFiles"), `Microsoft\Edge\Application\msedge.exe`)
	add(os.Getenv("ProgramFiles(x86)"), `Microsoft\Edge\Application\msedge.exe`)
	candidates = append(candidates,
		"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
		"/usr/bin/google-chrome",
		"/usr/bin/google-chrome-stable",
		"/usr/bin/chromium",
		"/usr/bin/chromium-browser",
	)

	for _, candidate := range candidates {
		if _, err := os.Stat(candidate); err == nil {
			return candidate
		}
	}
	return ""
}
