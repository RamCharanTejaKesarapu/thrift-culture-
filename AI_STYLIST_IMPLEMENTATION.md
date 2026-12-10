# Thrift Culture — AI Fashion Stylist Implementation

## 1. Architecture Overview
The AI Fashion Stylist extends the existing storefront and backend catalog infrastructure without duplicating product, cart, or inventory systems.

- **Service Module:** `src/lib/ai.ts` (`runStylistQuery`, `parseNaturalLanguageQuery`, `loadGroundedCatalog`, `getCompleteTheLook`)
- **Configuration & Usage Telemetry:** `src/lib/settings.ts` (`getSystemSettings`, `logAiUsage`) backed by `SystemSetting` and `AiUsageLog` models.
- **API Route:** `src/app/api/ai/stylist/route.ts` (`POST /api/ai/stylist`, optional `?stream=1` SSE streaming)
- **Storefront UI:**
  - Global slide-over drawer (`src/components/AiStylistDrawer.tsx`) with quick prompts, occasion/budget/size selectors, inline color/size variant selection, Wishlist toggle, Add-to-Bag, and Bundle checkout.
  - Full-page stylist studio (`src/app/stylist/page.tsx`) with multi-turn follow-up context (`history`), anchor product selector (`selectedProductId`), Complete Outfit Bundle card, and side-by-side comparison links (`/compare`).

---

## 2. Capabilities & Request Flow
1. **Rate Limiting & Admin Governance:** `POST /api/ai/stylist` reads dynamic `stylistRateLimitPerMin` and `aiEnabled` flags from `SystemSetting`. If `aiEnabled` is toggled off in `/admin`, requests cleanly return HTTP `503`.
2. **Natural-Language & Context Parsing (`parseNaturalLanguageQuery`):**
   - Extracts `gender`, `maxBudget` / `minBudget` (in ₹ INR), `occasion` (birthday/party, college/presentation/workwear, streetwear, wedding, summer), `colorTokens`, `sizeToken` (`XS`–`XXL`, waist `28`–`34`, kids sizes), and `outfitRequested`.
   - Merges up to 3 prior user turns (`history`) so follow-up queries retain budget, size, and style intent.
3. **Live Catalog Grounding:**
   - Queries `loadGroundedCatalog()` directly against active `Product`, `ProductVariant`, and `Inventory` tables (`quantity - reserved > 0`).
   - When `selectedSize` or a parsed `sizeToken` is active, filters products to items currently in stock in that exact size.
   - When `selectedProductId` is provided, excludes the anchor piece and boosts complementary categories (`Top` ↔ `Bottom`/`Outerwear`).
   - Synthesizes an `outfitBundle` when multi-piece outfit creation is requested, respecting `maxBudget` where achievable.
4. **LLM Integration + Deterministic Fallback:**
   - When `GEMINI_API_KEY` is present and `SystemSetting.aiProvider === "GEMINI"`, invokes Google Gemini REST API (`settings.aiModel`, defaulting to `gemini-2.5-flash`) with a strict grounding prompt listing only real catalog titles, slugs, INR prices, colors, sizes, and stock counts.
   - If the external AI provider is unconfigured, times out, or fails, falls back cleanly to a deterministic catalog ranking copy so shoppers never hit dead ends.
5. **Streaming Support:** Passing `?stream=1`, `body.stream = true`, or `Accept: text/event-stream` streams response chunks via Server-Sent Events (`text/event-stream`) followed by a final `{ type: "done", payload }` JSON frame.
6. **Guardrails:** Stylist recommendations are strictly read-only catalog suggestions; the AI cannot bypass stock validation, create orders, or authorize payments.
