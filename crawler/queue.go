package main

import (
	"fmt"
	"os"
	"strings"
)

// readSlugQueue loads merchant slugs from the discovery queue. Blank lines and
// lines starting with # are ignored; duplicates are removed.
func readSlugQueue(path string) ([]string, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("read queue %s: %w (run -discover-html first)", path, err)
	}
	slugs := normalizeSlugList(strings.Split(string(data), "\n"))
	if len(slugs) == 0 {
		return nil, fmt.Errorf("queue %s contains no merchant slugs", path)
	}
	return slugs, nil
}

// parseBrandList parses -brand (slugs or coupon URLs separated by commas).
func parseBrandList(raw string) ([]string, error) {
	items := strings.FieldsFunc(raw, func(r rune) bool {
		return r == ',' || r == '\n' || r == '\r'
	})
	slugs := normalizeSlugList(items)
	if len(slugs) == 0 {
		return nil, fmt.Errorf("-brand did not contain a valid merchant slug")
	}
	return slugs, nil
}

func normalizeSlugList(items []string) []string {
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
	return slugs
}
