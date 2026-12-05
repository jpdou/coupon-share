package main

import (
	"encoding/json"
	"fmt"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"golang.org/x/net/html"
)

// Groupon's current coupon pages render offers as Astro islands. Each tile has
// a CouponActionButton island with the offer id/type/terms and a CouponTileFooter
// island with title, expiry and usage signal.

type astroCouponAction struct {
	OfferID        int64  `json:"offerId"`
	OfferType      string `json:"offerType"`
	IsPremiumOffer bool   `json:"isPremiumOffer"`
	StaticCode     string `json:"staticCode"`
	MerchantName   string `json:"merchantName"`
	MerchantSlug   string `json:"merchantSlug"`
	OfferFallback  struct {
		OfferTitle         string `json:"OfferTitle"`
		ExpiryDateTime     string `json:"ExpiryDateTime"`
		TermsAndConditions struct {
			Terms string `json:"Terms"`
		} `json:"TermsAndConditions"`
		IsExclusive     bool   `json:"IsExclusive"`
		IsVerified      bool   `json:"IsVerified"`
		CalloutValue    string `json:"CalloutValue"`
		OfferStatistics *struct {
			RedemptionCount24Hr int `json:"RedemptionCount24Hr"`
			RedemptionCount7Day int `json:"RedemptionCount7Day"`
		} `json:"OfferStatistics"`
	} `json:"offerFallback"`
	OfferPosition int `json:"offerPosition"`
}

type astroCouponFooter struct {
	OfferTitle          string `json:"offerTitle"`
	ExpiryDateTime      string `json:"expiryDateTime"`
	CalloutValue        string `json:"calloutValue"`
	OfferType           string `json:"offerType"`
	UsageSignal         string `json:"usageSignal"`
	CouponID            string `json:"couponId"`
	IsVerified          bool   `json:"isVerified"`
	RedemptionCount7Day int    `json:"redemptionCount7Day"`
	TermsAndConditions  struct {
		Terms string `json:"Terms"`
	} `json:"termsAndConditions"`
}

type astroActionEntry struct {
	action astroCouponAction
	order  int
}

var (
	astroRatingRe  = regexp.MustCompile(`([0-9.]+)\s+out of 5 stars`)
	astroReviewsRe = regexp.MustCompile(`\(([0-9,]+)\s+reviews?\)`)
	astroHostRe    = regexp.MustCompile(`(?i)\b(?:https?://)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)\b`)
)

func parseAstroOffers(doc *html.Node, slug, merchantName, category string) []Offer {
	var actions []astroActionEntry
	footers := make(map[int64]astroCouponFooter)
	order := 0

	walk(doc, func(node *html.Node) {
		if node.Type != html.ElementNode || node.Data != "astro-island" {
			return
		}
		component := attr(node, "component-url")
		props := attr(node, "props")
		if props == "" {
			return
		}

		switch {
		case strings.Contains(component, "CouponActionButton"):
			var action astroCouponAction
			if err := decodeAstroProps(props, &action); err == nil && action.OfferID != 0 {
				order++
				actions = append(actions, astroActionEntry{action: action, order: order})
			}
		case strings.Contains(component, "CouponTileFooter"):
			var footer astroCouponFooter
			if err := decodeAstroProps(props, &footer); err == nil {
				if id := couponID(footer.CouponID); id != 0 {
					if _, exists := footers[id]; !exists {
						footers[id] = footer
					}
				}
			}
		}
	})

	if len(actions) == 0 {
		return nil
	}

	sort.SliceStable(actions, func(i, j int) bool {
		left, right := actions[i].action.OfferPosition, actions[j].action.OfferPosition
		if left == 0 || right == 0 {
			return actions[i].order < actions[j].order
		}
		return left < right
	})

	seen := make(map[int64]bool)
	offers := make([]Offer, 0, len(actions))
	featured := -1

	for _, entry := range actions {
		action := entry.action
		if action.OfferID == 0 || seen[action.OfferID] {
			continue
		}
		seen[action.OfferID] = true

		if action.MerchantSlug != "" && !strings.EqualFold(action.MerchantSlug, slug) {
			continue
		}

		footer := footers[action.OfferID]
		title := cleanText(action.OfferFallback.OfferTitle)
		if title == "" {
			title = cleanText(footer.OfferTitle)
		}
		if title == "" {
			continue
		}
		if !isRelevantOffer(title, "", merchantName, category) {
			continue
		}

		terms := cleanAstroTerms(action.OfferFallback.TermsAndConditions.Terms)
		if terms == "" {
			terms = cleanAstroTerms(footer.TermsAndConditions.Terms)
		}

		callout := cleanText(action.OfferFallback.CalloutValue)
		if callout == "" {
			callout = cleanText(footer.CalloutValue)
		}

		expires := parseISODate(action.OfferFallback.ExpiryDateTime)
		if expires == "" {
			expires = parseISODate(footer.ExpiryDateTime)
		}

		uses := 0
		if action.OfferFallback.OfferStatistics != nil {
			uses = action.OfferFallback.OfferStatistics.RedemptionCount24Hr
		}
		if uses == 0 {
			uses = firstInt(footer.UsageSignal)
		}

		code := ""
		if action.StaticCode != "" && !strings.Contains(action.StaticCode, "...") {
			code = validCode(action.StaticCode)
		}

		offerType := "deal"
		if code != "" {
			offerType = "code"
		}

		offer := Offer{
			ID:          fmt.Sprintf("%s-%d", slug, action.OfferID),
			Type:        offerType,
			Title:       title,
			Expires:     expires,
			Verified:    action.OfferFallback.IsVerified || footer.IsVerified,
			Uses:        uses,
			Terms:       terms,
			Description: fallbackDescription(offerType, strings.EqualFold(action.OfferType, "OnlineCode"), merchantName),
		}
		offer.Badge, offer.BadgeSub = offerBadge(callout, title)

		if action.OfferFallback.IsExclusive && featured == -1 {
			featured = len(offers)
		}
		if featured == -1 && strings.Contains(strings.ToLower(callout), "trending") {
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

func decodeAstroProps(raw string, target any) error {
	var value any
	if err := json.Unmarshal([]byte(raw), &value); err != nil {
		return err
	}
	decoded := decodeAstroValue(value)
	data, err := json.Marshal(decoded)
	if err != nil {
		return err
	}
	return json.Unmarshal(data, target)
}

// decodeAstroValue unwraps Astro's devalue encoding: [0, value] for a scalar or
// object, [1, [...]] for a list.
func decodeAstroValue(value any) any {
	switch typed := value.(type) {
	case map[string]any:
		decoded := make(map[string]any, len(typed))
		for key, item := range typed {
			decoded[key] = decodeAstroValue(item)
		}
		return decoded
	case []any:
		if len(typed) == 2 {
			if tag, ok := typed[0].(float64); ok {
				switch int(tag) {
				case 0:
					return decodeAstroValue(typed[1])
				case 1:
					list, _ := typed[1].([]any)
					decoded := make([]any, 0, len(list))
					for _, item := range list {
						decoded = append(decoded, decodeAstroValue(item))
					}
					return decoded
				}
			}
		}
		decoded := make([]any, 0, len(typed))
		for _, item := range typed {
			decoded = append(decoded, decodeAstroValue(item))
		}
		return decoded
	default:
		return value
	}
}

func cleanAstroTerms(raw string) string {
	value := cleanText(strings.ReplaceAll(raw, "|", ". "))
	value = strings.TrimSpace(strings.TrimSuffix(value, "."))
	if value == "" {
		return ""
	}
	return value + "."
}

func couponID(raw string) int64 {
	id, _ := strconv.ParseInt(strings.TrimPrefix(raw, "coupon-"), 10, 64)
	return id
}

func findMerchantRedirectNode(doc *html.Node) *html.Node {
	var found *html.Node
	walk(doc, func(node *html.Node) {
		if found != nil || node.Type != html.ElementNode || node.Data != "a" {
			return
		}
		if strings.Contains(attr(node, "href"), "/coupons/redirect/merchant/") && attr(node, "aria-label") != "" {
			found = node
		}
	})
	return found
}

func findAstroAbout(doc *html.Node) string {
	node := findMerchantRedirectNode(doc)
	if node == nil {
		return ""
	}
	aside := closestAncestor(node, "aside")
	if aside == nil {
		return ""
	}

	var about string
	walk(aside, func(candidate *html.Node) {
		if about != "" || candidate.Type != html.ElementNode || candidate.Data != "p" {
			return
		}
		text := nodeText(candidate)
		if len([]rune(text)) >= 80 {
			about = text
		}
	})
	return about
}

func astroStoreName(doc *html.Node) string {
	node := findMerchantRedirectNode(doc)
	if node == nil {
		return ""
	}
	label := attr(node, "aria-label")
	if i := strings.Index(label, ","); i > 0 {
		return cleanText(label[:i])
	}
	return ""
}

func astroWebsite(doc *html.Node) string {
	node := findMerchantRedirectNode(doc)
	if node == nil {
		return ""
	}
	match := astroHostRe.FindStringSubmatch(attr(node, "aria-label"))
	if match == nil {
		return ""
	}
	return match[0]
}

func closestAncestor(node *html.Node, tag string) *html.Node {
	for parent := node.Parent; parent != nil; parent = parent.Parent {
		if parent.Type == html.ElementNode && parent.Data == tag {
			return parent
		}
	}
	return nil
}

func structuredText(doc *html.Node) string {
	var b strings.Builder
	for _, script := range allByTag(doc, "script") {
		if !strings.Contains(strings.ToLower(attr(script, "type")), "ld+json") {
			continue
		}
		b.WriteString(rawText(script))
		b.WriteByte(' ')
		if b.Len() > 24000 {
			break
		}
	}
	return cleanText(b.String())
}

func astroRating(doc *html.Node) (float64, int) {
	var rating float64
	var reviews int

	walk(doc, func(node *html.Node) {
		if rating != 0 || node.Type != html.ElementNode {
			return
		}
		if match := astroRatingRe.FindStringSubmatch(attr(node, "aria-label")); match != nil {
			rating, _ = strconv.ParseFloat(match[1], 64)
		}
	})
	if rating == 0 {
		if match := astroRatingRe.FindStringSubmatch(nodeText(doc)); match != nil {
			rating, _ = strconv.ParseFloat(match[1], 64)
		}
	}
	if match := astroReviewsRe.FindStringSubmatch(nodeText(doc)); match != nil {
		value, _ := strconv.Atoi(strings.ReplaceAll(match[1], ",", ""))
		reviews = value
	}
	return rating, reviews
}
