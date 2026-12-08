package main

import (
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"

	"golang.org/x/net/html"
)

const maxLogoSize = 5 << 20

var logoContentTypes = map[string]string{
	"image/jpeg":    ".jpg",
	"image/jpg":     ".jpg",
	"image/png":     ".png",
	"image/webp":    ".webp",
	"image/gif":     ".gif",
	"image/svg+xml": ".svg",
	"image/avif":    ".avif",
}

var logoExtensions = []string{".jpg", ".png", ".webp", ".gif", ".svg", ".avif"}

// findLogo looks for the merchant logo image on the coupon page. Groupon marks
// it with an alt such as "Jeulia Jewelry logo".
func findLogo(doc *html.Node, merchantName string) (string, string) {
	name := strings.ToLower(strings.TrimSpace(merchantName))
	var src, alt string
	walk(doc, func(n *html.Node) {
		if src != "" || n.Type != html.ElementNode || n.Data != "img" {
			return
		}
		candidate := strings.TrimSpace(attr(n, "src"))
		candidateAlt := strings.TrimSpace(attr(n, "alt"))
		lowerAlt := strings.ToLower(candidateAlt)
		if candidate == "" || !strings.Contains(lowerAlt, "logo") {
			return
		}
		matchesMerchant := name != "" && strings.Contains(lowerAlt, name)
		matchesCDN := name == "" && strings.Contains(candidate, "/vouchercloud/")
		if matchesMerchant || matchesCDN {
			src = normalizeImageURL(candidate)
			alt = candidateAlt
		}
	})
	return src, alt
}

func normalizeImageURL(raw string) string {
	raw = strings.TrimSpace(raw)
	if strings.HasPrefix(raw, "//") {
		return "https:" + raw
	}
	return raw
}

// existingLogo returns the public path of an already downloaded logo for slug.
// It checks the actual extensions used by downloadLogo, so the returned path
// always matches the file on disk.
func existingLogo(dir, slug string) (string, bool) {
	for _, ext := range logoExtensions {
		name := slug + ext
		info, err := os.Stat(filepath.Join(dir, name))
		if err == nil && info.Mode().IsRegular() {
			return "/logos/" + name, true
		}
	}
	return "", false
}

// downloadLogo stores the image under dir as <slug>.<ext> and returns the
// public path (for Next.js assets in public/, e.g. /logos/jeulia.jpg).
func downloadLogo(client *http.Client, sourceURL, slug, dir string) (string, error) {
	req, err := http.NewRequest(http.MethodGet, sourceURL, nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("User-Agent", userAgent)
	req.Header.Set("Accept", "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8")
	req.Header.Set("Referer", "https://www.groupon.com/")

	resp, err := client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("HTTP %d", resp.StatusCode)
	}
	contentType := strings.ToLower(strings.TrimSpace(strings.Split(resp.Header.Get("Content-Type"), ";")[0]))
	if !strings.HasPrefix(contentType, "image/") {
		return "", fmt.Errorf("unexpected content type %q", contentType)
	}

	data, err := io.ReadAll(io.LimitReader(resp.Body, maxLogoSize+1))
	if err != nil {
		return "", err
	}
	if len(data) > maxLogoSize {
		return "", fmt.Errorf("image exceeds %d bytes", maxLogoSize)
	}
	if len(data) == 0 {
		return "", errors.New("empty image response")
	}

	ext := logoContentTypes[contentType]
	if ext == "" {
		ext = extensionFromURL(sourceURL)
	}

	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", fmt.Errorf("create logo directory: %w", err)
	}

	name := slug + ext
	tmp := filepath.Join(dir, "."+name+".tmp")
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return "", fmt.Errorf("write logo: %w", err)
	}
	if err := os.Rename(tmp, filepath.Join(dir, name)); err != nil {
		_ = os.Remove(tmp)
		return "", fmt.Errorf("replace logo: %w", err)
	}

	// Remove a previously downloaded logo with a different extension.
	for _, oldExt := range logoExtensions {
		if oldExt != ext {
			_ = os.Remove(filepath.Join(dir, slug+oldExt))
		}
	}
	return "/logos/" + name, nil
}

func extensionFromURL(rawURL string) string {
	path := rawURL
	if parsed, err := url.Parse(rawURL); err == nil {
		path = parsed.Path
	}
	switch strings.ToLower(filepath.Ext(path)) {
	case ".jpg", ".jpeg":
		return ".jpg"
	case ".png":
		return ".png"
	case ".webp":
		return ".webp"
	case ".gif":
		return ".gif"
	case ".svg":
		return ".svg"
	case ".avif":
		return ".avif"
	}
	return ".jpg"
}
