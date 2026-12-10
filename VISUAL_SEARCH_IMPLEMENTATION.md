# Thrift Culture — AI Visual Product Search Implementation

## 1. Architecture Overview
- **Service Module:** `src/lib/ai.ts` (`runVisualSearch`, `reindexVisualCatalog`, `buildProductVisualSignature`)
- **API Route:** `src/app/api/ai/visual-search/route.ts` (`POST /api/ai/visual-search`)
- **Admin Index Control:** `src/app/api/admin/ai-config/route.ts` (`POST { action: "REINDEX_VISUAL" }`) & `src/components/admin/AdminAiVisualTab.tsx`
- **Frontend UI:**
  - `src/components/SearchModal.tsx` (`VISUAL` tab inside header Search modal)
  - `src/app/stylist/page.tsx` (`Visual Image Match` tab with refinement filters)

---

## 2. Visual Indexing & Similarity Engine
1. **Product Visual Attribute Vectors (`Product.visualAttributesJson`, `Product.visualIndexedAt`):**
   - `reindexVisualCatalog()` analyzes every active product's title, description, category, collection tags, occasion tags, gender, and color hex codes (`Color.hexCode`).
   - Persists structured visual descriptors (`garmentTypes`, `patterns`, `styles`, `paletteHexes`, `tokens`) directly on the `Product` record so SQLite and PostgreSQL work identically without external vector DB dependencies.
   - Lazily indexes any unindexed active product before executing similarity scoring.
2. **Client & Server Multimodal Extraction:**
   - On image upload or device camera capture (`<input type="file" accept="image/*" capture="environment" />`), the browser draws a tiny 24×24 canvas sample client-side to compute an approximate dominant RGB hex (`dominantHex`).
   - When `GEMINI_API_KEY` is configured and `SystemSetting.aiEnabled` is enabled, `runVisualSearch()` sends the base64 image buffer to Gemini Vision (`gemini-2.5-flash`) with an attribute extraction prompt returning 8–12 garment/pattern/fabric/silhouette keywords.
   - Scores active products combining token overlap against indexed visual vectors and Euclidean RGB distance against catalog variant colors, producing a ranked `similarityPercent` (48–99%) alongside optional refinement filters (`gender`, `size`, `category`, `maxPrice`, `inStockOnly`).

---

## 3. Security, File Validation & Customer Privacy
- **Rate Limiting:** Governed dynamically via `SystemSetting.visualRateLimitPerMin` (default 15 req/min per IP).
- **Size & Type Validation:** Enforces a strict **5 MB** upload limit and checks both declared MIME (`image/jpeg`, `image/png`, `image/webp`, `image/gif`) and raw binary **magic-byte headers** (`FF D8 FF`, `89 50 4E 47`, `RIFF....WEBP`, `GIF`).
- **Zero-Retention Privacy Policy:** Uploaded shopper photographs are processed ephemerally inside Node.js `Buffer` memory and **never written to disk or cloud storage**.
