package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"unicode"

	"golang.org/x/net/html"
)

type pageMeta struct {
	StoreName   string
	Category    string
	Rating      float64
	Reviews     int
	Description string
}

type tileInfo struct {
	ID          string
	Title       string
	Description string
	Callout     string
	Code        string
	Expires     string
	Uses        int
}

type embeddedPage struct {
	MerchantName string          `json:"merchantName"`
	Coupons      []embeddedOffer `json:"coupons"`
}

type embeddedOffer struct {
	CalloutValue     string `json:"calloutValue"`
	OfferTitle       string `json:"offerTitle"`
	OfferDescription string `json:"offerDescription"`
	OfferStatistics  *struct {
		RedemptionCount7Day int `json:"redemptionCount7Day"`
		RedemptionCount24Hr int `json:"redemptionCount24Hr"`
	} `json:"offerStatistics"`
	OfferID        int64   `json:"offerId"`
	OfferType      string  `json:"offerType"`
	ExpiryDateTime string  `json:"expiryDateTime"`
	IsExclusive    bool    `json:"isExclusive"`
	IsPremiumOffer bool    `json:"isPremiumOffer"`
	IsVerified     bool    `json:"isVerified"`
	Code           *string `json:"code"`
}

var (
	digitsOnly = regexp.MustCompile(`^\d+$`)
	offerIDRe  = regexp.MustCompile(`"offerId"\s*:\s*(\d+)`)
)

func parseMerchant(slug string, body []byte) (*Merchant, error) {
	doc, err := html.Parse(bytes.NewReader(body))
	if err != nil {
		return nil, fmt.Errorf("parse HTML: %w", err)
	}

	meta := parseStructuredData(doc)
	embeddedName, embeddedOffers := parseEmbeddedOffers(doc)

	store := &Merchant{Slug: slug}
	store.Name = cleanText(meta.StoreName)
	if store.Name == "" {
		store.Name = cleanText(embeddedName)
	}
	if store.Name == "" {
		store.Name = findStoreName(doc)
	}
	if store.Name == "" {
		store.Name = prettySlug(slug)
	}

	store.Category = mapCategory(meta.Category)
	if store.Category == "" {
		store.Category = mapCategory(findCategoryLink(doc))
	}
	if store.Category == "" {
		if nameCategory := mapCategory(store.Name); canonicalCategories[nameCategory] {
			store.Category = nameCategory
		}
	}
	if store.Category == "" {
		store.Category = "Other"
	}

	store.Rating = meta.Rating
	store.Reviews = meta.Reviews
	store.About = findAbout(doc)
	if store.About == "" {
		store.About = cleanText(meta.Description)
	}
	store.Tagline = firstSentence(store.About, 120)
	if store.Tagline == "" {
		store.Tagline = store.Name + " coupons and deals"
	}
	store.Website, store.WebsiteURL = findWebsite(doc)
	store.Logo = makeLogo(slug, store.Name)
	if src, alt := findLogo(doc, store.Name); src != "" {
		store.Logo.SourceURL = src
		store.Logo.Alt = alt
	}

	astroOffers := parseAstroOffers(doc, slug, store.Name, store.Category)
	if len(astroOffers) > 0 {
		store.Offers = astroOffers
	} else {
		tiles := parseTiles(doc)
		store.Offers = buildOffers(embeddedOffers, tiles, slug, store.Name, store.Category)
	}

	pageText := findMerchantText(doc) + " " + structuredText(doc) + " " + store.About
	store.Shipping = findShipping(store.Offers, store.Name, pageText)
	store.Returns = findReturns(pageText)
	store.Founded = findFounded(pageText)

	return store, nil
}

func parseStructuredData(doc *html.Node) pageMeta {
	var meta pageMeta

	for _, script := range allByTag(doc, "script") {
		if !strings.Contains(strings.ToLower(attr(script, "type")), "ld+json") {
			continue
		}

		var raw map[string]any
		if err := json.Unmarshal([]byte(rawText(script)), &raw); err != nil {
			continue
		}

		if entity, ok := raw["mainEntity"].(map[string]any); ok {
			if name := asString(entity["name"]); name != "" {
				meta.StoreName = name
			}
			if rating, ok := entity["aggregateRating"].(map[string]any); ok {
				meta.Rating = asFloat(rating["ratingValue"])
				meta.Reviews = asInt(rating["ratingCount"])
			}
		}
		if breadcrumb, ok := raw["breadcrumb"].(map[string]any); ok {
			if name := breadcrumbCategory(breadcrumb); name != "" {
				meta.Category = name
			}
		}
		if strings.EqualFold(asString(raw["@type"]), "WebPage") {
			if description := asString(raw["description"]); description != "" {
				meta.Description = description
			}
		}
	}

	if meta.Rating == 0 || meta.Reviews == 0 {
		rating, reviews := astroRating(doc)
		if meta.Rating == 0 {
			meta.Rating = rating
		}
		if meta.Reviews == 0 {
			meta.Reviews = reviews
		}
	}

	return meta
}

func breadcrumbCategory(breadcrumb map[string]any) string {
	items, _ := breadcrumb["itemListElement"].([]any)
	if len(items) < 3 {
		// Pages without a category crumb look like "Coupons > ExpressVPN";
		// the second item is the merchant, not a category.
		return ""
	}

	type crumb struct {
		name string
		id   string
	}
	crumbs := make([]crumb, 0, len(items))
	for _, raw := range items {
		entry, ok := raw.(map[string]any)
		if !ok {
			continue
		}
		item := crumb{name: asString(entry["name"])}
		switch value := entry["item"].(type) {
		case map[string]any:
			if item.name == "" {
				item.name = asString(value["name"])
			}
			item.id = asString(value["@id"])
		case string:
			item.id = value
		}
		crumbs = append(crumbs, item)
	}
	if len(crumbs) < 3 {
		return ""
	}

	// Prefer an explicit category crumb when Groupon provides one.
	for i := len(crumbs) - 2; i >= 0; i-- {
		if strings.Contains(crumbs[i].id, "/coupons/categories/") {
			return crumbs[i].name
		}
	}
	// Otherwise the last crumb is the merchant and the one before it is the category.
	return crumbs[len(crumbs)-2].name
}

func parseEmbeddedOffers(doc *html.Node) (string, []embeddedOffer) {
	var (
		bestName    string
		bestOffers  []embeddedOffer
		bestIsNamed bool
	)

	for _, script := range allByTag(doc, "script") {
		if !strings.EqualFold(attr(script, "type"), "application/json") {
			continue
		}
		raw := rawText(script)
		if !strings.Contains(raw, `"coupons"`) {
			continue
		}

		var page embeddedPage
		if err := json.Unmarshal([]byte(raw), &page); err != nil || len(page.Coupons) == 0 {
			continue
		}

		named := page.MerchantName != ""
		better := len(page.Coupons) > len(bestOffers)
		if named && (!bestIsNamed || better) {
			bestOffers = page.Coupons
			bestName = page.MerchantName
			bestIsNamed = true
		} else if !bestIsNamed && better {
			bestOffers = page.Coupons
		}
	}

	return bestName, bestOffers
}

func buildOffers(embedded []embeddedOffer, tiles []tileInfo, slug, merchantName, category string) []Offer {
	if len(embedded) > 0 {
		return offersFromEmbedded(embedded, tiles, slug, merchantName, category)
	}
	return offersFromTiles(tiles, slug, merchantName, category)
}

func offersFromEmbedded(embedded []embeddedOffer, tiles []tileInfo, slug, merchantName, category string) []Offer {
	byID := make(map[string]tileInfo, len(tiles))
	byTitle := make(map[string]tileInfo, len(tiles))
	for _, tile := range tiles {
		if tile.ID != "" {
			byID[tile.ID] = tile
		}
		byTitle[strings.ToLower(tile.Title)] = tile
	}

	offers := make([]Offer, 0, len(embedded))
	featured := -1

	for _, item := range embedded {
		title := cleanText(item.OfferTitle)
		if title == "" {
			continue
		}
		if isForeignOffer(title, merchantName) {
			continue
		}

		tile, hasTile := byID[strconv.FormatInt(item.OfferID, 10)]
		if !hasTile {
			tile, hasTile = byTitle[strings.ToLower(title)]
		}

		tileDescription := ""
		if hasTile {
			tileDescription = tile.Description
		}
		if !isRelevantOffer(title, cleanText(item.OfferDescription+" "+tileDescription), merchantName, category) {
			continue
		}

		code := ""
		if item.Code != nil {
			code = validCode(*item.Code)
		}
		if code == "" && hasTile {
			code = tile.Code
		}

		jsonDescription := cleanOfferDescription(item.OfferDescription)
		description := ""
		if hasTile {
			description = tile.Description
		}
		if description == "" {
			description = jsonDescription
		}

		terms := ""
		if len([]rune(description)) > 220 {
			terms = description
			description = ""
		}
		if terms == "" && len([]rune(jsonDescription)) > 220 {
			terms = jsonDescription
		}
		if description == "" && len([]rune(jsonDescription)) <= 220 {
			description = jsonDescription
		}

		offer := Offer{
			Type:        "deal",
			Title:       title,
			Description: description,
			Code:        code,
			Expires:     parseISODate(item.ExpiryDateTime),
			Verified:    item.IsVerified,
			Terms:       terms,
		}
		if offer.Expires == "" && hasTile {
			offer.Expires = tile.Expires
		}
		if code != "" {
			offer.Type = "code"
		}
		if item.OfferStatistics != nil {
			offer.Uses = item.OfferStatistics.RedemptionCount24Hr
		}
		if offer.Uses == 0 && hasTile && tile.Uses > 0 {
			offer.Uses = tile.Uses
		}
		offer.Badge, offer.BadgeSub = offerBadge(item.CalloutValue, title)
		if offer.Description == "" {
			needsCode := item.OfferType == "OnlineCode" || strings.Contains(strings.ToLower(title), "code")
			offer.Description = fallbackDescription(offer.Type, needsCode, merchantName)
		}

		switch {
		case item.OfferID != 0:
			offer.ID = fmt.Sprintf("%s-%d", slug, item.OfferID)
		case hasTile && tile.ID != "":
			offer.ID = slug + "-" + tile.ID
		default:
			offer.ID = fmt.Sprintf("%s-%d", slug, len(offers)+1)
		}

		switch {
		case item.IsExclusive && featured == -1:
			featured = len(offers)
		case strings.Contains(strings.ToLower(item.CalloutValue), "trending") && featured == -1:
			featured = len(offers)
		}

		offers = append(offers, offer)
	}

	if featured == -1 && len(offers) > 0 {
		featured = 0
	}
	if featured >= 0 && featured < len(offers) {
		offers[featured].Featured = true
	}
	return offers
}

func offersFromTiles(tiles []tileInfo, slug, merchantName, category string) []Offer {
	offers := make([]Offer, 0, len(tiles))
	featured := -1

	for _, tile := range tiles {
		if isForeignOffer(tile.Title, merchantName) {
			continue
		}
		if !isRelevantOffer(tile.Title, tile.Description, merchantName, category) {
			continue
		}

		description := tile.Description
		terms := ""
		if len([]rune(description)) > 220 {
			terms = description
			description = ""
		}

		offer := Offer{
			Type:        "deal",
			Title:       tile.Title,
			Description: description,
			Code:        tile.Code,
			Expires:     tile.Expires,
			Verified:    false,
			Uses:        tile.Uses,
			Terms:       terms,
		}
		if tile.Code != "" {
			offer.Type = "code"
		}
		offer.Badge, offer.BadgeSub = offerBadge(tile.Callout, tile.Title)
		if offer.Description == "" {
			needsCode := strings.Contains(strings.ToLower(tile.Title), "code")
			offer.Description = fallbackDescription(offer.Type, needsCode, merchantName)
		}

		if tile.ID != "" {
			offer.ID = slug + "-" + tile.ID
		} else {
			offer.ID = fmt.Sprintf("%s-%d", slug, len(offers)+1)
		}

		if len(offers) == 0 || strings.Contains(strings.ToLower(tile.Callout), "trending") {
			featured = len(offers)
		}
		offers = append(offers, offer)
	}

	if featured >= 0 && featured < len(offers) {
		offers[featured].Featured = true
	}
	return offers
}

func parseTiles(doc *html.Node) []tileInfo {
	nodes := allByClass(doc, "coupon-offer-tile")
	tiles := make([]tileInfo, 0, len(nodes))
	for _, node := range nodes {
		tile := tileInfo{
			ID:          extractOfferID(node),
			Title:       nodeText(findByClass(node, "coupon-tile-title")),
			Description: cleanOfferDescription(nodeText(findByClass(node, "coupon-tile-description"))),
			Callout:     nodeText(findByClass(node, "coupon-tile-callout")),
			Code:        extractCode(node),
			Expires:     parseExpiry(nodeText(findByClass(node, "coupon-tile-expiry"))),
			Uses:        firstInt(nodeText(findByClass(node, "coupon-tile-used"))),
		}
		if tile.Title == "" {
			continue
		}
		tiles = append(tiles, tile)
	}
	return tiles
}

func fallbackDescription(offerType string, needsCode bool, merchantName string) string {
	if offerType == "code" {
		return fmt.Sprintf("Use this code at checkout to save at %s.", merchantName)
	}
	if needsCode {
		return fmt.Sprintf("This offer requires a code. Open it on Groupon to reveal the code for %s.", merchantName)
	}
	return fmt.Sprintf("No code needed. Open this offer on Groupon and continue to %s to redeem it.", merchantName)
}

func extractOfferID(tile *html.Node) string {
	if node := findByClass(tile, "coupon-background"); node != nil {
		for _, key := range []string{"data-bhc", "id"} {
			value := strings.TrimSpace(attr(node, key))
			value = strings.TrimPrefix(value, "coupon:")
			value = strings.TrimPrefix(value, "offer-")
			if digitsOnly.MatchString(value) {
				return value
			}
		}
	}
	for _, script := range allByTag(tile, "script") {
		if match := offerIDRe.FindStringSubmatch(rawText(script)); match != nil {
			return match[1]
		}
	}
	return ""
}

func extractCode(tile *html.Node) string {
	var code string
	walk(tile, func(node *html.Node) {
		if node.Type != html.ElementNode {
			return
		}
		for _, attribute := range node.Attr {
			switch strings.ToLower(attribute.Key) {
			case "data-code", "data-promo-code", "data-coupon-code", "data-clipboard-text":
				if value := validCode(attribute.Val); value != "" {
					code = value
				}
			}
		}
		if hasClass(node, "coupon-code") {
			if value := validCode(nodeText(node)); value != "" {
				code = value
			}
		}
	})
	return code
}

func validCode(raw string) string {
	code := strings.TrimSpace(strings.Trim(raw, `"'`))
	if len(code) < 3 || len(code) > 40 {
		return ""
	}
	if strings.ContainsAny(code, " \t\r\n/") || strings.Contains(code, "://") {
		return ""
	}

	hasLetter := false
	for _, r := range code {
		if unicode.IsLetter(r) {
			hasLetter = true
			break
		}
	}
	if !hasLetter {
		return ""
	}
	return strings.ToUpper(code)
}

func findStoreName(doc *html.Node) string {
	if node := findByClass(doc, "hero-title-text"); node != nil {
		name := nodeText(node)
		name = strings.TrimSuffix(name, " Coupons")
		name = strings.TrimSuffix(name, " coupons")
		if name != "" {
			return name
		}
	}
	for _, node := range allByClass(doc, "merchant-heading") {
		text := nodeText(node)
		if i := strings.Index(text, ":"); i >= 0 {
			if name := strings.TrimSpace(text[i+1:]); name != "" {
				return name
			}
		}
	}
	return astroStoreName(doc)
}

func findCategoryLink(doc *html.Node) string {
	var breadcrumb *html.Node
	walk(doc, func(node *html.Node) {
		if breadcrumb != nil || node.Type != html.ElementNode || node.Data != "nav" {
			return
		}
		if strings.EqualFold(attr(node, "aria-label"), "Breadcrumb") {
			breadcrumb = node
		}
	})
	if breadcrumb == nil {
		return ""
	}

	var name string
	walk(breadcrumb, func(node *html.Node) {
		if name != "" || node.Type != html.ElementNode || node.Data != "a" {
			return
		}
		if strings.Contains(attr(node, "href"), "/coupons/categories/") {
			name = nodeText(node)
		}
	})
	return name
}

func findAbout(doc *html.Node) string {
	if node := findByClass(doc, "merchant-text"); node != nil {
		return nodeText(node)
	}
	return findAstroAbout(doc)
}

func findMerchantText(doc *html.Node) string {
	var b strings.Builder
	for _, node := range allByClass(doc, "merchant-text") {
		b.WriteString(nodeText(node))
		b.WriteByte(' ')
		if b.Len() > 12000 {
			break
		}
	}
	return b.String()
}

func findWebsite(doc *html.Node) (string, string) {
	raw := nodeText(findByClass(doc, "merchant-outlink"))
	if raw == "" {
		raw = astroWebsite(doc)
	}
	if raw == "" {
		raw = firstExternalHost(doc)
	}

	host := normalizeHost(raw)
	if host == "" {
		return "", ""
	}
	return strings.TrimPrefix(host, "www."), "https://" + host
}

func normalizeHost(raw string) string {
	host := cleanText(raw)
	host = strings.TrimPrefix(host, "https://")
	host = strings.TrimPrefix(host, "http://")
	host = strings.TrimSuffix(host, "/")
	if i := strings.IndexAny(host, "/?#"); i >= 0 {
		host = host[:i]
	}
	host = strings.ToLower(host)
	if !strings.Contains(host, ".") {
		return ""
	}
	return host
}

func firstExternalHost(doc *html.Node) string {
	var host string
	walk(doc, func(node *html.Node) {
		if host != "" || node.Type != html.ElementNode || node.Data != "a" {
			return
		}
		href := attr(node, "href")
		if !strings.HasPrefix(href, "http") {
			return
		}
		parsed, err := url.Parse(href)
		if err != nil {
			return
		}
		candidate := strings.TrimPrefix(strings.ToLower(parsed.Hostname()), "www.")
		if candidate == "" || ignoredHost(candidate) {
			return
		}
		host = candidate
	})
	return host
}

func ignoredHost(host string) bool {
	ignored := []string{
		"groupon.com", "grouponcdn.com", "facebook.com", "twitter.com", "x.com",
		"instagram.com", "youtube.com", "pinterest.com", "linkedin.com", "tiktok.com",
		"google.com", "archive.org", "schema.org", "gstatic.com",
		"google-analytics.com", "googletagmanager.com",
	}
	for _, domain := range ignored {
		if host == domain || strings.HasSuffix(host, "."+domain) {
			return true
		}
	}
	return false
}

func asString(value any) string {
	switch typed := value.(type) {
	case string:
		return typed
	case float64:
		return strconv.FormatFloat(typed, 'f', -1, 64)
	case json.Number:
		return typed.String()
	default:
		return ""
	}
}

func asFloat(value any) float64 {
	parsed, _ := strconv.ParseFloat(strings.TrimSpace(asString(value)), 64)
	return parsed
}

func asInt(value any) int {
	parsed, _ := strconv.ParseFloat(strings.TrimSpace(asString(value)), 64)
	return int(parsed)
}

func prettySlug(slug string) string {
	parts := strings.Split(slug, "-")
	for i, part := range parts {
		runes := []rune(part)
		if len(runes) > 0 {
			runes[0] = unicode.ToUpper(runes[0])
		}
		parts[i] = string(runes)
	}
	return strings.Join(parts, " ")
}

func walk(node *html.Node, visit func(*html.Node)) {
	visit(node)
	for child := node.FirstChild; child != nil; child = child.NextSibling {
		walk(child, visit)
	}
}

func allByTag(root *html.Node, tag string) []*html.Node {
	var nodes []*html.Node
	walk(root, func(node *html.Node) {
		if node.Type == html.ElementNode && node.Data == tag {
			nodes = append(nodes, node)
		}
	})
	return nodes
}

func allByClass(root *html.Node, class string) []*html.Node {
	var nodes []*html.Node
	walk(root, func(node *html.Node) {
		if node.Type == html.ElementNode && hasClass(node, class) {
			nodes = append(nodes, node)
		}
	})
	return nodes
}

func findByClass(root *html.Node, class string) *html.Node {
	var found *html.Node
	walk(root, func(node *html.Node) {
		if found == nil && node.Type == html.ElementNode && hasClass(node, class) {
			found = node
		}
	})
	return found
}

func hasClass(node *html.Node, class string) bool {
	for _, attribute := range node.Attr {
		if attribute.Key != "class" {
			continue
		}
		for _, token := range strings.Fields(attribute.Val) {
			if token == class {
				return true
			}
		}
	}
	return false
}

func attr(node *html.Node, key string) string {
	if node == nil {
		return ""
	}
	for _, attribute := range node.Attr {
		if strings.EqualFold(attribute.Key, key) {
			return attribute.Val
		}
	}
	return ""
}

// nodeText returns visible text, skipping script and style contents.
func nodeText(node *html.Node) string {
	if node == nil {
		return ""
	}
	var b strings.Builder
	var collect func(*html.Node)
	collect = func(current *html.Node) {
		if current.Type == html.TextNode {
			b.WriteString(current.Data)
			b.WriteByte(' ')
			return
		}
		if current.Type == html.ElementNode && (current.Data == "script" || current.Data == "style") {
			return
		}
		for child := current.FirstChild; child != nil; child = child.NextSibling {
			collect(child)
		}
	}
	collect(node)
	return cleanText(b.String())
}

// rawText returns all text including script contents.
func rawText(node *html.Node) string {
	if node == nil {
		return ""
	}
	var b strings.Builder
	var collect func(*html.Node)
	collect = func(current *html.Node) {
		if current.Type == html.TextNode {
			b.WriteString(current.Data)
		}
		for child := current.FirstChild; child != nil; child = child.NextSibling {
			collect(child)
		}
	}
	collect(node)
	return b.String()
}
