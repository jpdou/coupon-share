// Command all-merchants writes every store from the generated catalog summary
// (data/generated/catalog.json) to a CSV file. It never reads the original
// per-merchant files under data/merchants.
//
// Sorting matches top-merchants: offerCount desc, reviews desc, rating desc,
// then name asc (case-insensitive), then slug asc.
package main

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"

	"couponshare/crawler/internal/merchantlist"
)

func main() {
	catalogPath := flag.String("catalog", "", "path to catalog.json (default: auto-detect data/generated/catalog.json)")
	outPath := flag.String("out", "", "CSV output path (default: all-merchants.csv next to catalog.json)")
	flag.Parse()

	if err := run(*catalogPath, *outPath); err != nil {
		fmt.Fprintln(os.Stderr, "all-merchants:", err)
		os.Exit(1)
	}
}

func run(catalogPath, outPath string) error {
	if catalogPath == "" {
		root, err := merchantlist.FindRepoRoot()
		if err != nil {
			return err
		}
		catalogPath = filepath.Join(root, "data", "generated", "catalog.json")
	}
	if outPath == "" {
		outPath = filepath.Join(filepath.Dir(catalogPath), "all-merchants.csv")
	}

	stores, err := merchantlist.Load(catalogPath)
	if err != nil {
		return err
	}

	merchantlist.Sort(stores)

	if err := merchantlist.WriteCSV(outPath, stores); err != nil {
		return err
	}

	fmt.Printf("source: %s\n", catalogPath)
	fmt.Println("sort:")
	fmt.Println("  1. offerCount desc")
	fmt.Println("  2. reviews desc")
	fmt.Println("  3. rating desc")
	fmt.Println("  4. name asc (case-insensitive)")
	fmt.Println("  5. slug asc")
	fmt.Printf("merchants: %d\n", len(stores))
	fmt.Printf("output: %s\n", outPath)
	return nil
}
