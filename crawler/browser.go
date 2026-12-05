package main

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/chromedp/cdproto/cdp"
	"github.com/chromedp/cdproto/emulation"
	"github.com/chromedp/cdproto/page"
	"github.com/chromedp/chromedp"
)

// browserFetcher drives a real Chrome instance so requests carry Chrome's
// native TLS fingerprint and headers instead of Go's HTTP client fingerprint.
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

// Fetch navigates a fresh Chrome tab to rawURL and returns the rendered HTML.
func (b *browserFetcher) Fetch(rawURL string, timeout time.Duration) ([]byte, error) {
	tabCtx, tabCancel := chromedp.NewContext(b.browserCtx)
	defer tabCancel()

	ctx, cancel := context.WithTimeout(tabCtx, timeout)
	defer cancel()

	err := chromedp.Do(ctx,
		b.prepareAction(),
		chromedp.Navigate(rawURL),
		chromedp.WaitReady(chromedp.CSS("body")),
	)
	if err != nil {
		return nil, err
	}

	// Wait for Cloudflare's interstitial to resolve and for the client-rendered
	// merchant sidebar to appear. The coupon islands are server-rendered, but the
	// sidebar/about/website are filled in after hydration.
	start := time.Now()
	deadline := start.Add(25 * time.Second)
	for {
		state, err := chromedp.Run(ctx, chromedp.Evaluate[pageState](`(() => ({
			blocked: document.title.includes('Just a moment') || (document.body ? document.body.innerText.includes('Access Restricted') : false),
			buttons: document.querySelectorAll('astro-island[component-url*="CouponActionButton"]').length,
			merchant: !!document.querySelector('a[href*="/coupons/redirect/merchant/"]')
		}))()`))
		if err != nil {
			return nil, err
		}

		if !state.Blocked && state.Buttons > 0 && state.Merchant {
			// One short settle for any remaining client-side rendering.
			_ = chromedp.Do(ctx, chromedp.Sleep(1500*time.Millisecond))
			break
		}
		if !state.Blocked && time.Since(start) > 10*time.Second {
			break
		}
		if time.Now().After(deadline) {
			break
		}
		if err := chromedp.Do(ctx, chromedp.Sleep(time.Second)); err != nil {
			break
		}
	}

	html, err := chromedp.Run(ctx, chromedp.OuterHTML(chromedp.CSS("html")))
	if err != nil {
		return nil, err
	}
	return []byte(html), nil
}

type pageState struct {
	Blocked  bool `json:"blocked"`
	Buttons  int  `json:"buttons"`
	Merchant bool `json:"merchant"`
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
