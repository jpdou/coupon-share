package main

import (
	"fmt"
	"hash/fnv"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode"
)

var (
	percentRe      = regexp.MustCompile(`(\d{1,3})\s*%`)
	dollarRe       = regexp.MustCompile(`\$\s*([0-9][0-9,]*)`)
	bogoRe         = regexp.MustCompile(`(?i)\bbogo\b|buy\s+(?:one|1)\s*,?\s*get\s+(?:one|1)`)
	mdyRe          = regexp.MustCompile(`(\d{1,2})/(\d{1,2})/(\d{2,4})`)
	returnDaysRe   = regexp.MustCompile(`(?i)(\d{1,3})[\s-]*days?\b[^.]{0,40}?\breturns?\b`)
	foundedRe      = regexp.MustCompile(`(?i)(?:founded|established|since)\s+(?:in\s+)?(1[89]\d{2}|20\d{2})`)
	integerRe      = regexp.MustCompile(`\d+`)
	atBrandRe      = regexp.MustCompile(`(?i)\bat\s+([A-Z][A-Za-z0-9'’&.]*(?:\s+[A-Z][A-Za-z0-9'’&.]*){0,3})`)
	trailingIDRe   = regexp.MustCompile(`([.!?])\s+\d{2,4}$`)
	shippingTextRe = regexp.MustCompile(`(?i)free\s+(?:standard\s+)?shipping\s+(?:on|for|with)?\s*(?:all\s+)?(?:orders?\s*)?(?:over|above|of|\+)?\s*\$?\s*(\d{2,4})`)
)

var commerceRe = regexp.MustCompile(`(?i)\b(?:off|save|sale|shipping|gift|discount|code|clearance|deal|free|reward|members?|membership|military|coupons?|promos?|prices?|buy|shop|collections?|vip|programmes?|programs?|subscri\w*|newsletters?|exclusive|bonus|earn|points|cashback)\b|%`)

var (
	jewelryRe     = regexp.MustCompile(`(?i)\b(?:jewel\w*|ring\w*|necklace\w*|bracelet\w*|diamond\w*|watch\w*|charm\w*|earring\w*|gold\w*|silver\w*|gem\w*|moissanite\w*|engagement\w*|wedding\w*)\b`)
	fashionRe     = regexp.MustCompile(`(?i)\b(?:fashion\w*|apparel\w*|clothing|shoes?|sneakers?|bags?|dress\w*|style\w*|wear\w*|outfits?|accessor\w*)\b`)
	beautyRe      = regexp.MustCompile(`(?i)\b(?:beauty|skincare\w*|cosmetics?|makeup|fragrances?|hair\w*|spa|serums?|cream\w*)\b`)
	travelRe      = regexp.MustCompile(`(?i)\b(?:travel\w*|hotels?|flights?|vacations?|cruise\w*|resorts?|bookings?|trips?)\b`)
	electronicsRe = regexp.MustCompile(`(?i)\b(?:electronic\w*|tech\w*|laptops?|computers?|phones?|tv|audio|headphones?|cameras?|gadgets?)\b`)
	homeRe        = regexp.MustCompile(`(?i)\b(?:home\w*|furniture|decor\w*|kitchen\w*|bedding|mattress\w*|garden\w*|living)\b`)
	foodRe        = regexp.MustCompile(`(?i)\b(?:food\w*|restaurants?|meals?|delivery|grocer\w*|drinks?|coffee|pizza|dining)\b`)
)

var merchantStopWords = map[string]bool{
	"a": true, "an": true, "and": true, "at": true, "beauty": true, "brand": true,
	"brands": true, "by": true, "co": true, "company": true, "for": true,
	"group": true, "in": true, "inc": true, "jewelers": true, "jewellery": true,
	"jewelry": true, "llc": true, "of": true, "on": true, "our": true,
	"shop": true, "store": true, "stores": true, "the": true, "to": true,
	"with": true, "your": true,
}

var genericAtWords = map[string]bool{
	"a": true, "all": true, "an": true, "any": true, "checkout": true,
	"full": true, "groupon": true, "least": true, "location": true,
	"locations": true, "minimum": true, "no": true, "once": true,
	"online": true, "our": true, "participating": true, "price": true,
	"prices": true, "purchase": true, "purchases": true, "regular": true,
	"retail": true, "select": true, "selected": true, "sitewide": true,
	"store": true, "stores": true, "the": true, "these": true, "this": true,
	"those": true, "up": true, "your": true,
}

var logoGradients = []string{
	"linear-gradient(135deg,#6d28d9,#db2777)",
	"linear-gradient(135deg,#111827,#4b5563)",
	"linear-gradient(135deg,#1d4ed8,#0ea5e9)",
	"linear-gradient(135deg,#b91c1c,#ef4444)",
	"linear-gradient(135deg,#ea580c,#f59e0b)",
	"linear-gradient(135deg,#0f766e,#14b8a6)",
	"linear-gradient(135deg,#7c3aed,#2563eb)",
	"linear-gradient(135deg,#be123c,#fb7185)",
}

func cleanText(value string) string {
	value = strings.ReplaceAll(value, "\u00a0", " ")
	return strings.Join(strings.Fields(value), " ")
}

// cleanOfferDescription removes tracking numbers appended after the final sentence.
func cleanOfferDescription(value string) string {
	value = cleanText(value)
	return trailingIDRe.ReplaceAllString(value, "$1")
}

func mapCategory(raw string) string {
	value := strings.ToLower(cleanText(raw))
	if value == "" {
		return ""
	}
	switch {
	case containsAny(value, "jewel", "watch"):
		return "Jewelry"
	case containsAny(value, "fashion", "apparel", "clothing", "shoe", "accessor", "bag"):
		return "Fashion"
	case containsAny(value, "beauty", "health", "spa", "cosmetic", "skincare"):
		return "Beauty"
	case containsAny(value, "travel", "hotel", "flight", "vacation", "cruise", "car rental"):
		return "Travel"
	case containsAny(value, "electronic", "tech", "computer", "phone", "audio", "camera",
		"software", "vpn", "internet", "security", "streaming", "hosting"):
		return "Electronics"
	case containsAny(value, "home", "furniture", "garden", "kitchen", "living", "decor"):
		return "Home & Living"
	case containsAny(value, "food", "drink", "restaurant", "dining", "grocery", "cafe", "pizza"):
		return "Food & Drink"
	}
	return cleanText(raw)
}

var canonicalCategories = map[string]bool{
	"Jewelry":       true,
	"Fashion":       true,
	"Beauty":        true,
	"Travel":        true,
	"Electronics":   true,
	"Home & Living": true,
	"Food & Drink":  true,
}

func containsAny(value string, needles ...string) bool {
	for _, needle := range needles {
		if strings.Contains(value, needle) {
			return true
		}
	}
	return false
}

func offerBadge(callout, title string) (string, string) {
	source := cleanText(callout)
	if !hasOfferSignal(source) {
		source = cleanText(title)
	}
	value := strings.ToLower(source)

	if strings.Contains(value, "free shipping") {
		return "FREE", "SHIPPING"
	}
	if strings.Contains(value, "free gift") {
		return "FREE", "GIFT"
	}
	if strings.Contains(value, "gift card") {
		return "GIFT", "CARD"
	}
	if match := percentRe.FindStringSubmatch(value); match != nil {
		return match[1] + "%", "OFF"
	}
	if match := dollarRe.FindStringSubmatch(value); match != nil {
		return "$" + strings.ReplaceAll(match[1], ",", ""), "OFF"
	}
	if bogoRe.MatchString(value) {
		return "BOGO", "DEAL"
	}
	if strings.Contains(value, "free") {
		return "FREE", "OFFER"
	}
	return "DEAL", "OFFER"
}

func hasOfferSignal(value string) bool {
	lower := strings.ToLower(value)
	return percentRe.MatchString(lower) ||
		dollarRe.MatchString(lower) ||
		bogoRe.MatchString(lower) ||
		strings.Contains(lower, "free") ||
		strings.Contains(lower, "gift")
}

// isForeignOffer drops ads injected into the coupon list for another brand,
// e.g. "20% Off ... at Mom'ent" on the Jeulia page.
func isForeignOffer(title, merchantName string) bool {
	merchant := strings.ToLower(cleanText(merchantName))
	if merchant == "" {
		return false
	}

	for _, match := range atBrandRe.FindAllStringSubmatch(title, -1) {
		candidate := strings.ToLower(strings.TrimSpace(match[1]))
		if candidate == "" {
			continue
		}
		if strings.Contains(merchant, candidate) || strings.Contains(candidate, merchant) {
			continue
		}
		if sharesToken(candidate, merchant) {
			continue
		}
		firstWord := strings.Fields(candidate)[0]
		if genericAtWords[firstWord] {
			continue
		}
		return true
	}
	return false
}

// isRelevantOffer drops unrelated ads that carry no merchant, category or
// shopping signal (e.g. finance apps injected on a jewelry coupon page).
func isRelevantOffer(title, description, merchantName, category string) bool {
	text := title + " " + description
	if mentionsMerchant(text, merchantName) || commerceRe.MatchString(text) {
		return true
	}
	if pattern := categoryPattern(category); pattern != nil && pattern.MatchString(text) {
		return true
	}
	return false
}

func mentionsMerchant(text, merchantName string) bool {
	tokens := make(map[string]bool)
	for _, token := range splitWords(merchantName) {
		if len(token) > 1 && !merchantStopWords[token] {
			tokens[token] = true
		}
	}
	for _, word := range splitWords(text) {
		if tokens[word] {
			return true
		}
	}
	return false
}

func categoryPattern(category string) *regexp.Regexp {
	switch category {
	case "Jewelry":
		return jewelryRe
	case "Fashion":
		return fashionRe
	case "Beauty":
		return beautyRe
	case "Travel":
		return travelRe
	case "Electronics":
		return electronicsRe
	case "Home & Living":
		return homeRe
	case "Food & Drink":
		return foodRe
	}
	return nil
}

func sharesToken(left, right string) bool {
	tokens := make(map[string]bool)
	for _, token := range splitWords(right) {
		if len(token) > 1 {
			tokens[token] = true
		}
	}
	for _, token := range splitWords(left) {
		if tokens[token] {
			return true
		}
	}
	return false
}

func splitWords(value string) []string {
	return strings.FieldsFunc(strings.ToLower(value), func(r rune) bool {
		return !(r >= 'a' && r <= 'z' || r >= '0' && r <= '9')
	})
}

func parseISODate(value string) string {
	value = strings.TrimSpace(value)
	if value == "" {
		return ""
	}
	if parsed, err := time.Parse(time.RFC3339Nano, value); err == nil {
		return parsed.UTC().Format("2006-01-02")
	}
	if parsed, err := time.Parse("2006-01-02T15:04:05", value); err == nil {
		return parsed.Format("2006-01-02")
	}
	return parseExpiry(value)
}

func parseExpiry(raw string) string {
	value := cleanText(raw)
	if value == "" {
		return ""
	}

	lower := strings.ToLower(value)
	if strings.HasPrefix(lower, "expires") {
		value = strings.TrimSpace(value[len("expires"):])
	} else if strings.HasPrefix(lower, "exp.") {
		value = strings.TrimSpace(value[len("exp."):])
	}
	value = strings.Trim(strings.TrimSpace(value), ".")

	layouts := []string{
		"1/2/2006", "01/02/2006", "1/2/06",
		"Jan 2, 2006", "January 2, 2006", "Jan 2 2006",
		"2006-01-02",
	}
	for _, layout := range layouts {
		if parsed, err := time.Parse(layout, value); err == nil {
			return parsed.Format("2006-01-02")
		}
	}

	if match := mdyRe.FindStringSubmatch(value); match != nil {
		month, _ := strconv.Atoi(match[1])
		day, _ := strconv.Atoi(match[2])
		year, _ := strconv.Atoi(match[3])
		if year < 100 {
			year += 2000
		}
		if month >= 1 && month <= 12 && day >= 1 && day <= 31 {
			return time.Date(year, time.Month(month), day, 0, 0, 0, 0, time.UTC).Format("2006-01-02")
		}
	}
	return ""
}

func firstInt(value string) int {
	match := integerRe.FindString(value)
	number, _ := strconv.Atoi(match)
	return number
}

func firstSentence(value string, maxRunes int) string {
	value = cleanText(value)
	if value == "" {
		return ""
	}

	runes := []rune(value)
	for i, r := range runes {
		if r == '.' || r == '!' || r == '?' {
			if i+1 == len(runes) || runes[i+1] == ' ' {
				return string(runes[:i+1])
			}
		}
	}
	if len(runes) > maxRunes {
		return string(runes[:maxRunes]) + "..."
	}
	return value
}

func makeLogo(slug, name string) Logo {
	hasher := fnv.New32a()
	_, _ = hasher.Write([]byte(slug))
	return Logo{
		Text: initials(name),
		Bg:   logoGradients[int(hasher.Sum32())%len(logoGradients)],
	}
}

func initials(name string) string {
	var b strings.Builder
	count := 0
	for _, field := range strings.Fields(name) {
		runes := []rune(field)
		if len(runes) == 0 {
			continue
		}
		r := runes[0]
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			b.WriteRune(unicode.ToUpper(r))
			count++
			if count == 2 {
				break
			}
		}
	}
	if b.Len() == 0 {
		return "?"
	}
	return b.String()
}

func findShipping(offers []Offer, merchantName, pageText string) string {
	// Only treat an offer as the shipping policy when the title itself is a
	// free-shipping statement; titles that merely mention free shipping (e.g.
	// "35% Off ... with Free Shipping") are discount offers, not policies.
	for _, offer := range offers {
		title := cleanText(offer.Title)
		title = strings.TrimSpace(strings.TrimSuffix(title, " at "+merchantName))
		prefix := merchantName + ":"
		if len(title) >= len(prefix) && strings.EqualFold(title[:len(prefix)], prefix) {
			title = strings.TrimSpace(title[len(prefix):])
		}
		if strings.HasPrefix(strings.ToLower(title), "free shipping") {
			return title
		}
	}

	lower := strings.ToLower(pageText)
	if match := shippingTextRe.FindStringSubmatch(lower); match != nil {
		return fmt.Sprintf("Free shipping on orders over $%s", match[1])
	}
	if strings.Contains(lower, "free shipping with no minimum") {
		return "Free shipping with no minimum"
	}
	if strings.Contains(lower, "free shipping on all orders") {
		return "Free shipping on all orders"
	}
	return ""
}

func findReturns(text string) string {
	if match := returnDaysRe.FindStringSubmatch(text); match != nil {
		days, _ := strconv.Atoi(match[1])
		if days > 0 && days <= 365 {
			return fmt.Sprintf("%d-day returns", days)
		}
	}
	if strings.Contains(strings.ToLower(text), "free returns") {
		return "Free returns"
	}
	return ""
}

func findFounded(text string) int {
	match := foundedRe.FindStringSubmatch(text)
	if match == nil {
		return 0
	}
	year, _ := strconv.Atoi(match[1])
	if year < 1800 || year > time.Now().Year() {
		return 0
	}
	return year
}
