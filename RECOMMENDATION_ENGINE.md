# Thrift Culture — Personalized Recommendation Engine

## 1. Architecture Overview
- **Engine:** `src/lib/ai.ts` (`getPersonalizedRecommendations`, `getCompleteTheLook`)
- **Endpoints:**
  - `GET /api/ai/recommendations` (returns `{ personalized, preferences, products, sections }`)
  - `GET/POST /api/recently-viewed`
  - `GET/PATCH/DELETE /api/account/preferences`
- **UI:** `src/components/PersonalizedHomeRail.tsx`, `src/app/account/page.tsx`

---

## 2. Hybrid Scoring Signals
When `SystemSetting.personalizationEnabled`, `User.personalizationEnabled`, and `User.analyticsConsent` are true, `getPersonalizedRecommendations()` ranks active in-stock products (`availableStock > 0`) by combining:
1. **Explicit Customer Preferences (`User.preferencesJson`):** Preferred categories (+18), favorite colors (+12), preferred sizes verified in stock (+10).
2. **Browsing History (`RecentlyViewed`):** Recently inspected departments (+20) and categories (+18).
3. **Wishlist Affinity (`Wishlist`):** Categories & genders of saved wishlist items (+15–20).
4. **Verified Purchase History (`OrderItem`):** Categories previously purchased by the user (+14).
5. **Search Query Intent (`SearchLog`):** Terms matching the customer's recent searches (+14).
6. **Editorial Merchandising & Ratings:** `isTrending` (+12), `isNewArrival` (+8), `ratingAvg * 2`.

---

## 3. Personalized Storefront Rails (`sections`)
- `recommendedForYou` ("Picked For You")
- `basedOnBrowsing`
- `similarToWishlist` ("Similar to Your Wishlist")
- `trendingInCategory`
- `newArrivalsMatchingPrefs`
- `personalizedDeals` ("Personalized Archive Offers" on sale)
- `continueShopping` / `/api/recently-viewed` ("Recently Viewed")

---

## 4. Privacy & Customer Controls
- Customers can customize `preferredCategories`, `preferredColors`, and `preferredSizes`, toggle `personalizationEnabled` / `analyticsConsent` off at any time in `/account` → *Alerts & Privacy*, or click **Clear History** (`DELETE /api/account/preferences`) to purge their `RecentlyViewed` and `SearchLog` rows.
- When personalization is disabled by the shopper or administrator, `/api/ai/recommendations` serves non-personalized trending bestsellers (`personalized: false`).
