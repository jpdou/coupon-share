// Command top-merchants selects a ranked merchant list from the generated
// catalog summary (data/generated/catalog.json). It never reads the
// per-merchant files under data/merchants.
//
// Selection:
//   - keep stores whose category exactly matches -category (case-insensitive)
//   - sort by offerCount desc, reviews desc, rating desc,
//     then name asc (case-insensitive), then slug asc
//   - update at most -limit rows (default 100) of the selected category in
//     the CSV file; rows of other categories already in the file are kept
//
// If the catalog contains fewer matching stores than -limit, every match is
// written and a warning is printed; other categories are never mixed in.
package main

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"couponshare/crawler/internal/merchantlist"
)

func main() {
	catalogPath := flag.String("catalog", "", "path to catalog.json (default: auto-detect data/generated/catalog.json)")
	category := flag.String("category", "", "category to keep (required, case-insensitive exact match)")
	limit := flag.Int("limit", 100, "maximum number of merchants to write")
	outPath := flag.String("out", "", "CSV output path (default: top-merchants.csv next to catalog.json)")
	flag.Parse()

	if err := run(*catalogPath, *category, *limit, *outPath); err != nil {
		fmt.Fprintln(os.Stderr, "top-merchants:", err)
		os.Exit(1)
	}
}

func run(catalogPath, category string, limit int, outPath string) error {
	category = strings.TrimSpace(category)
	if category == "" {
		return fmt.Errorf("-category is required (case-insensitive exact match)")
	}
	if limit < 1 {
		return fmt.Errorf("-limit must be at least 1")
	}

	if catalogPath == "" {
		root, err := merchantlist.FindRepoRoot()
		if err != nil {
			return err
		}
		catalogPath = filepath.Join(root, "data", "generated", "catalog.json")
	}
	if outPath == "" {
		outPath = filepath.Join(filepath.Dir(catalogPath), "top-merchants.csv")
	}

	stores, err := merchantlist.Load(catalogPath)
	if err != nil {
		return err
	}

	matched := filterByCategory(stores, category)
	merchantlist.Sort(matched)

	totalMatched := len(matched)
	if len(matched) > limit {
		matched = matched[:limit]
	}

	if err := merchantlist.UpdateCSV(outPath, category, matched); err != nil {
		return err
	}

	fmt.Printf("source: %s\n", catalogPath)
	fmt.Printf("filter: category == %q (case-insensitive)\n", category)
	fmt.Println("sort:")
	fmt.Println("  1. offerCount desc")
	fmt.Println("  2. reviews desc")
	fmt.Println("  3. rating desc")
	fmt.Println("  4. name asc (case-insensitive)")
	fmt.Println("  5. slug asc")
	fmt.Printf("matched: %d, limit: %d, written: %d\n", totalMatched, limit, len(matched))
	fmt.Printf("update: replaced rows of category %q only; rows of other categories are preserved\n", category)
	if totalMatched < limit {
		fmt.Fprintf(os.Stderr, "warning: catalog has only %d %q merchant(s), fewer than the requested %d; wrote all matches without mixing other categories\n", totalMatched, category, limit)
	}
	fmt.Printf("output: %s\n", outPath)
	return nil
}

func filterByCategory(stores []merchantlist.Store, category string) []merchantlist.Store {
	matched := make([]merchantlist.Store, 0, len(stores))
	for _, s := range stores {
		if s.Slug == "" || !strings.EqualFold(strings.TrimSpace(s.Category), category) {
			continue
		}
		matched = append(matched, s)
	}
	return matched
}
