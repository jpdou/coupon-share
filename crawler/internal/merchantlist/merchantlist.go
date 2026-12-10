// Package merchantlist shared catalog loading, sorting, and CSV output for
// commands that read data/generated/catalog.json.
package merchantlist

import (
	"encoding/csv"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
)

type catalog struct {
	Stores []Store `json:"stores"`
}

// Store is the subset of a catalog store needed by the merchant list tools.
type Store struct {
	Slug       string  `json:"slug"`
	Name       string  `json:"name"`
	Category   string  `json:"category"`
	OfferCount int     `json:"offerCount"`
	Reviews    int     `json:"reviews"`
	Rating     float64 `json:"rating"`
}

// Load reads only the generated catalog summary, never the original
// per-merchant JSON files.
func Load(path string) ([]Store, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, fmt.Errorf("open catalog: %w", err)
	}
	defer f.Close()

	var c catalog
	if err := json.NewDecoder(f).Decode(&c); err != nil {
		return nil, fmt.Errorf("decode catalog: %w", err)
	}
	return c.Stores, nil
}

// Sort applies the shared ranking: offerCount desc, reviews desc, rating desc,
// then name asc (case-insensitive), then slug asc.
func Sort(stores []Store) {
	sort.Slice(stores, func(i, j int) bool {
		a, b := stores[i], stores[j]
		if a.OfferCount != b.OfferCount {
			return a.OfferCount > b.OfferCount
		}
		if a.Reviews != b.Reviews {
			return a.Reviews > b.Reviews
		}
		if a.Rating != b.Rating {
			return a.Rating > b.Rating
		}
		an, bn := strings.ToLower(a.Name), strings.ToLower(b.Name)
		if an != bn {
			return an < bn
		}
		return a.Slug < b.Slug
	})
}

// WriteCSV writes the shared list columns to path, replacing the whole file.
func WriteCSV(path string, stores []Store) error {
	return writeCSVRows(path, storeRows(stores))
}

// UpdateCSV writes the given stores' rows to path, replacing only existing
// data rows whose category column matches category (case-insensitive) and
// keeping all other rows. A missing file behaves like WriteCSV.
func UpdateCSV(path string, category string, stores []Store) error {
	kept, err := otherCategoryRows(path, category)
	if err != nil {
		return err
	}
	return writeCSVRows(path, append(kept, storeRows(stores)...))
}

func storeRows(stores []Store) [][]string {
	rows := make([][]string, 0, len(stores))
	for _, s := range stores {
		rows = append(rows, []string{
			s.Slug,
			s.Name,
			s.Category,
			strconv.Itoa(s.OfferCount),
			strconv.Itoa(s.Reviews),
			strconv.FormatFloat(s.Rating, 'f', 1, 64),
		})
	}
	return rows
}

func writeCSVRows(path string, rows [][]string) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return fmt.Errorf("create output directory: %w", err)
	}
	f, err := os.Create(path)
	if err != nil {
		return fmt.Errorf("create output: %w", err)
	}
	defer f.Close()

	// UTF-8 BOM keeps the Chinese headers readable when opened in Excel.
	if _, err := f.WriteString("\ufeff"); err != nil {
		return fmt.Errorf("write BOM: %w", err)
	}

	w := csv.NewWriter(f)
	if err := w.Write([]string{"slug", "名称", "分类", "优惠数", "评价数", "评分"}); err != nil {
		return fmt.Errorf("write header: %w", err)
	}
	for _, row := range rows {
		if err := w.Write(row); err != nil {
			return fmt.Errorf("write row: %w", err)
		}
	}
	w.Flush()
	if err := w.Error(); err != nil {
		return fmt.Errorf("flush CSV: %w", err)
	}
	return nil
}

// otherCategoryRows reads the existing CSV at path and returns its data rows
// that do not belong to category. A missing file yields no rows.
func otherCategoryRows(path, category string) ([][]string, error) {
	f, err := os.Open(path)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil, nil
		}
		return nil, fmt.Errorf("open existing CSV: %w", err)
	}
	defer f.Close()

	r := csv.NewReader(f)
	r.FieldsPerRecord = -1
	rows, err := r.ReadAll()
	if err != nil {
		return nil, fmt.Errorf("read existing CSV: %w", err)
	}
	kept := make([][]string, 0, len(rows))
	for i, row := range rows {
		if i == 0 && len(row) > 0 && strings.TrimPrefix(row[0], "\ufeff") == "slug" {
			continue
		}
		if len(row) > 2 && strings.EqualFold(strings.TrimSpace(row[2]), category) {
			continue
		}
		kept = append(kept, row)
	}
	return kept, nil
}

// FindRepoRoot walks up from the working directory until it finds the
// generated catalog, so commands work from the repository root or crawler/.
func FindRepoRoot() (string, error) {
	start, err := os.Getwd()
	if err != nil {
		return "", err
	}
	dir := start
	for {
		if _, err := os.Stat(filepath.Join(dir, "data", "generated", "catalog.json")); err == nil {
			return dir, nil
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			break
		}
		dir = parent
	}
	return "", fmt.Errorf("could not find data/generated/catalog.json above %s; pass -catalog", start)
}
