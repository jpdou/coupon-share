package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os"
)

// Merchant mirrors one entry of STORES in assets/js/data.js.
type Merchant struct {
	Slug       string  `json:"slug"`
	Name       string  `json:"name"`
	Category   string  `json:"category"`
	Tagline    string  `json:"tagline"`
	Rating     float64 `json:"rating"`
	Reviews    int     `json:"reviews"`
	About      string  `json:"about"`
	Website    string  `json:"website"`
	WebsiteURL string  `json:"websiteUrl"`
	Founded    int     `json:"founded"`
	Shipping   string  `json:"shipping"`
	Returns    string  `json:"returns"`
	Logo       Logo    `json:"logo"`
	Offers     []Offer `json:"offers"`
}

// Logo mirrors the badge used by the front-end. ImageURL/Alt are filled when a
// real logo can be downloaded; Text/Bg stay as the fallback.
type Logo struct {
	Text      string `json:"text"`
	Bg        string `json:"bg"`
	ImageURL  string `json:"imageUrl,omitempty"`
	Alt       string `json:"alt,omitempty"`
	SourceURL string `json:"-"`
}

// Offer mirrors one entry of offers in assets/js/data.js.
type Offer struct {
	ID          string `json:"id"`
	Type        string `json:"type"`
	Badge       string `json:"badge"`
	BadgeSub    string `json:"badgeSub"`
	Title       string `json:"title"`
	Description string `json:"description"`
	Code        string `json:"code,omitempty"`
	Expires     string `json:"expires"`
	Verified    bool   `json:"verified"`
	Uses        int    `json:"uses"`
	Terms       string `json:"terms"`
	Featured    bool   `json:"featured,omitempty"`
}

func writeJSON(path string, store *Merchant) error {
	var buf bytes.Buffer
	encoder := json.NewEncoder(&buf)
	encoder.SetIndent("", "  ")
	encoder.SetEscapeHTML(false)
	if err := encoder.Encode(store); err != nil {
		return fmt.Errorf("encode JSON: %w", err)
	}
	data := buf.Bytes()

	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return fmt.Errorf("write %s: %w", tmp, err)
	}
	if err := os.Rename(tmp, path); err != nil {
		_ = os.Remove(tmp)
		return fmt.Errorf("replace %s: %w", path, err)
	}
	return nil
}
