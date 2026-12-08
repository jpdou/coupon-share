package main

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"time"

	fhttp "github.com/bogdanfinn/fhttp"
	tls_client "github.com/bogdanfinn/tls-client"
	"github.com/bogdanfinn/tls-client/profiles"
)

// credentials is the browser state copied onto every HTTP request: the full
// Cookie header plus the matching Chrome User-Agent / client hints.
type credentials struct {
	cookieHeader string
	userAgent    string
	brands       string
	mobile       bool
	platform     string
}

func (c credentials) mobileHint() string {
	if c.mobile {
		return "?1"
	}
	return "?0"
}

func (c credentials) platformHint() string {
	platform := c.platform
	if platform == "" {
		platform = "Windows"
	}
	return fmt.Sprintf("%q", platform)
}

// tlsHTTPClient sends plain HTTP requests with Chrome's TLS and HTTP/2
// fingerprint. Groupon rejects Go's native client fingerprint even with valid
// cookies, so every page fetch goes through this client.
type tlsHTTPClient struct {
	client  tls_client.HttpClient
	timeout time.Duration
}

func newTLSHTTPClient(timeout time.Duration) (*tlsHTTPClient, error) {
	seconds := int(timeout / time.Second)
	if seconds < 1 {
		seconds = 1
	}

	client, err := tls_client.NewHttpClient(
		tls_client.NewNoopLogger(),
		tls_client.WithClientProfile(profiles.Chrome_154),
		tls_client.WithTimeoutSeconds(seconds),
	)
	if err != nil {
		return nil, fmt.Errorf("create TLS client: %w", err)
	}
	return &tlsHTTPClient{client: client, timeout: timeout}, nil
}

// Get fetches rawURL and returns the body plus the HTTP status code.
func (c *tlsHTTPClient) Get(rawURL string, cred credentials) ([]byte, int, error) {
	ctx, cancel := context.WithTimeout(context.Background(), c.timeout)
	defer cancel()

	req, err := fhttp.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
	if err != nil {
		return nil, 0, err
	}
	req.Header = fhttp.Header{
		"sec-ch-ua":                 {cred.brands},
		"sec-ch-ua-mobile":          {cred.mobileHint()},
		"sec-ch-ua-platform":        {cred.platformHint()},
		"upgrade-insecure-requests": {"1"},
		"user-agent":                {cred.userAgent},
		"accept":                    {"text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7"},
		"sec-fetch-site":            {"none"},
		"sec-fetch-mode":            {"navigate"},
		"sec-fetch-user":            {"?1"},
		"sec-fetch-dest":            {"document"},
		"accept-language":           {"en-US,en;q=0.9"},
		"cookie":                    {cred.cookieHeader},
		fhttp.HeaderOrderKey: {
			"sec-ch-ua",
			"sec-ch-ua-mobile",
			"sec-ch-ua-platform",
			"upgrade-insecure-requests",
			"user-agent",
			"accept",
			"sec-fetch-site",
			"sec-fetch-mode",
			"sec-fetch-user",
			"sec-fetch-dest",
			"accept-encoding",
			"accept-language",
			"cookie",
		},
		fhttp.PHeaderOrderKey: {":method", ":authority", ":scheme", ":path"},
	}

	resp, err := c.client.Do(req)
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
