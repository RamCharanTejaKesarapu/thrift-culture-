import { prisma } from "./prisma";
import { getSystemSettings, logAiUsage } from "./settings";

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export interface ParsedIntent {
  keywords: string[];
  gender?: "WOMEN" | "MEN" | "KIDS" | "UNISEX";
  maxBudget?: number;
  minBudget?: number;
  occasion?: string;
  sizeToken?: string;
  outfitRequested?: boolean;
  colorTokens: string[];
}

export interface StylistHistoryTurn {
  role: "user" | "assistant";
  text: string;
}

const KNOWN_COLORS = [
  "black",
  "cream",
  "ivory",
  "burgundy",
  "wine",
  "charcoal",
  "grey",
  "gray",
  "indigo",
  "blue",
  "cobalt",
  "green",
  "sage",
  "white",
  "denim",
];

const KNOWN_OCCASIONS = [
  "birthday",
  "presentation",
  "casual",
  "college",
  "streetwear",
  "workwear",
  "work",
  "office",
  "formal",
  "party",
  "evening",
  "date",
  "brunch",
  "wedding",
  "summer",
  "travel",
  "winter",
  "school",
  "play",
  "weekend",
];

const SIZE_TOKENS = ["XS", "S", "M", "L", "XL", "XXL", "28", "30", "32", "34", "4-6Y", "7-9Y", "10-12Y"];

export function parseNaturalLanguageQuery(raw: string): ParsedIntent {
  const text = raw.toLowerCase();
  const intent: ParsedIntent = { keywords: [], colorTokens: [] };

  if (/\b(women|woman|ladies|girl|dress|blazer)\b/.test(text)) {
    intent.gender = "WOMEN";
  } else if (/\b(men|man|mens|guys|oxford)\b/.test(text)) {
    intent.gender = "MEN";
  } else if (/\b(kids|kid|child|children|junior|mini)\b/.test(text)) {
    intent.gender = "KIDS";
  }

  const underMatch = text.match(/(?:under|below|less than|max|budget|within)\s*₹?\s*(\d{3,5})/);
  if (underMatch) {
    intent.maxBudget = Number(underMatch[1]);
  }
  const aboveMatch = text.match(/(?:above|over|min|from)\s*₹?\s*(\d{3,5})/);
  if (aboveMatch) {
    intent.minBudget = Number(aboveMatch[1]);
  }

  for (const occ of KNOWN_OCCASIONS) {
    if (text.includes(occ)) {
      intent.occasion =
        occ === "office" || occ === "work" || occ === "presentation"
          ? "workwear"
          : occ === "birthday" || occ === "party"
            ? "evening"
            : occ;
      break;
    }
  }

  for (const clr of KNOWN_COLORS) {
    if (text.includes(clr)) intent.colorTokens.push(clr);
  }

  const sizeMatch = raw.match(/\b(?:size\s+)(XS|XXL|XL|S|M|L|28|30|32|34|4-6Y|7-9Y|10-12Y)\b/i);
  if (sizeMatch && SIZE_TOKENS.includes(sizeMatch[1].toUpperCase())) {
    intent.sizeToken = sizeMatch[1].toUpperCase();
  }

  intent.outfitRequested = /\b(outfit|complete|look|bundle|pair|matching|trousers|presentation|wedding|party|birthday)\b/.test(
    text
  );

  const stopWords = new Set([
    "i",
    "me",
    "my",
    "for",
    "a",
    "an",
    "the",
    "under",
    "below",
    "above",
    "with",
    "and",
    "or",
    "in",
    "to",
    "find",
    "show",
    "recommend",
    "suggest",
    "give",
    "build",
    "within",
    "outfit",
    "outfits",
    "look",
    "something",
    "wear",
    "budget",
    "inr",
    "rs",
    "rupees",
    "size",
  ]);

  intent.keywords = text
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w) && !/^\d+$/.test(w));

  return intent;
}

export async function loadGroundedCatalog() {
  const products = await prisma.product.findMany({
    where: { isActive: true },
    include: {
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      variants: {
        where: { isActive: true },
        include: { size: true, color: true, inventory: true },
      },
    },
  });

  return products.map((p) => {
    const stock = p.variants.reduce(
      (sum, v) =>
        sum + Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)),
      0
    );
    const colors = Array.from(new Map(p.variants.map((v) => [v.color.id, v.color])).values());
    const sizes = Array.from(new Map(p.variants.map((v) => [v.size.id, v.size])).values());
    const inStockSizes = new Set(
      p.variants
        .filter((v) => Math.max(0, (v.inventory?.quantity ?? 0) - (v.inventory?.reserved ?? 0)) > 0)
        .map((v) => v.size.code.toUpperCase())
    );
    return {
      ...p,
      availableStock: stock,
      colors,
      sizes,
      inStockSizeCodes: Array.from(inStockSizes),
    };
  });
}

function buildProductVisualSignature(p: Awaited<ReturnType<typeof loadGroundedCatalog>>[number]) {
  const raw = `${p.title} ${p.description} ${p.category.name} ${p.collectionTag || ""} ${p.occasionTags || ""}`.toLowerCase();
  const garmentTypes = [
    "blazer",
    "sweatshirt",
    "jacket",
    "jeans",
    "denim",
    "trouser",
    "shirt",
    "dress",
    "knit",
    "sweater",
    "pullover",
    "hoodie",
    "top",
    "tee",
    "co-ord",
  ].filter((g) => raw.includes(g));

  const patterns = ["striped", "ribbed", "solid", "fleece", "linen", "wool", "cotton", "washed", "vintage"].filter(
    (pat) => raw.includes(pat)
  );
  const styles = ["minimal", "oversized", "relaxed", "tailored", "cropped", "boxy", "streetwear", "workwear"].filter(
    (st) => raw.includes(st)
  );

  const tokens = Array.from(
    new Set([
      ...garmentTypes,
      ...patterns,
      ...styles,
      ...p.colors.map((c) => c.name.toLowerCase()),
      p.gender.toLowerCase(),
      p.category.slug.toLowerCase(),
    ])
  );

  return {
    garmentTypes,
    patterns,
    styles,
    gender: p.gender,
    paletteHexes: p.colors.map((c) => ({ name: c.name, hexCode: c.hexCode })),
    tokens,
  };
}

export async function reindexVisualCatalog() {
  const catalog = await loadGroundedCatalog();
  let indexedCount = 0;
  for (const p of catalog) {
    const signature = buildProductVisualSignature(p);
    await prisma.product.update({
      where: { id: p.id },
      data: {
        visualAttributesJson: JSON.stringify(signature),
        visualIndexedAt: new Date(),
      },
    });
    indexedCount += 1;
  }
  return { indexedCount, totalActive: catalog.length };
}

function isBottomGarment(text: string): boolean {
  return /\b(jean|jeans|denim|trouser|pant|skirt|dress)\b/i.test(text);
}

function isOuterwearGarment(text: string): boolean {
  return /\b(blazer|jacket|coat|hoodie|cardigan)\b/i.test(text);
}

export async function runStylistQuery(params: {
  message: string;
  history?: StylistHistoryTurn[];
  budget?: number;
  occasion?: string;
  gender?: string;
  selectedSize?: string;
  selectedProductId?: string;
  userId?: string | null;
}) {
  const startMs = Date.now();
  const settings = await getSystemSettings();
  if (!settings.aiEnabled) {
    await logAiUsage({
      userId: params.userId,
      feature: "STYLIST",
      provider: "DISABLED",
      model: settings.aiModel,
      latencyMs: Date.now() - startMs,
      success: false,
      errorMessage: "AI Stylist disabled in Admin settings",
      resultsCount: 0,
    });
    throw new Error("AI Stylist is temporarily disabled by store administrators.");
  }

  const catalog = await loadGroundedCatalog();
  const inStock = catalog.filter((p) => p.availableStock > 0);

  // Merge conversational follow-up context from previous user turns
  const priorUserText = (params.history || [])
    .filter((h) => h.role === "user")
    .slice(-3)
    .map((h) => h.text)
    .join(" ");
  const priorParsed = parseNaturalLanguageQuery(priorUserText);
  const currentParsed = parseNaturalLanguageQuery(params.message);

  const mergedParsed: ParsedIntent = {
    keywords: Array.from(new Set([...currentParsed.keywords, ...priorParsed.keywords.slice(0, 4)])),
    colorTokens:
      currentParsed.colorTokens.length > 0 ? currentParsed.colorTokens : priorParsed.colorTokens,
    gender: currentParsed.gender || priorParsed.gender,
    maxBudget: currentParsed.maxBudget ?? priorParsed.maxBudget,
    minBudget: currentParsed.minBudget ?? priorParsed.minBudget,
    occasion: currentParsed.occasion || priorParsed.occasion,
    sizeToken: currentParsed.sizeToken || priorParsed.sizeToken,
    outfitRequested: currentParsed.outfitRequested || priorParsed.outfitRequested,
  };

  const targetBudget = params.budget ?? mergedParsed.maxBudget;
  const targetGender = (params.gender || mergedParsed.gender || "").toUpperCase();
  const targetOccasion = (params.occasion || mergedParsed.occasion || "").toLowerCase();
  const targetSize = (params.selectedSize || mergedParsed.sizeToken || "").toUpperCase();

  const anchorProduct = params.selectedProductId
    ? catalog.find((p) => p.id === params.selectedProductId)
    : undefined;

  let candidates = inStock;
  if (targetSize) {
    const withSize = candidates.filter((p) => p.inStockSizeCodes.includes(targetSize));
    if (withSize.length > 0) candidates = withSize;
  }

  if (targetBudget && targetBudget >= 400) {
    const withinBudget = candidates.filter((p) => p.basePrice <= targetBudget);
    if (withinBudget.length > 0) {
      candidates = withinBudget;
    }
  }

  const scored = candidates
    .filter((p) => !anchorProduct || p.id !== anchorProduct.id)
    .map((p) => {
      let score = 0;
      const haystack = `${p.title} ${p.description} ${p.category.name} ${p.collectionTag || ""} ${p.occasionTags || ""} ${p.colors.map((c) => c.name).join(" ")}`.toLowerCase();

      if (targetGender && (p.gender === targetGender || p.gender === "UNISEX")) {
        score += 20;
      } else if (targetGender && p.gender !== targetGender) {
        score -= 22;
      }

      if (targetBudget) {
        if (p.basePrice <= targetBudget) score += 16;
        else score -= 35;
      }

      if (targetOccasion && haystack.includes(targetOccasion)) {
        score += 22;
      }

      for (const kw of mergedParsed.keywords) {
        if (haystack.includes(kw)) score += 12;
      }
      for (const clr of mergedParsed.colorTokens) {
        if (haystack.includes(clr)) score += 16;
      }

      if (anchorProduct) {
        // Pair complementary garments cleanly with anchor product
        if (p.gender === anchorProduct.gender || p.gender === "UNISEX") score += 12;
        if (p.categoryId !== anchorProduct.categoryId) score += 18;
      }

      if (targetSize && p.inStockSizeCodes.includes(targetSize)) {
        score += 10;
      }

      if (p.isTrending) score += 4;
      if (p.isNewArrival) score += 3;

      return { product: p, score };
    });

  scored.sort((a, b) => b.score - a.score);
  const topMatches = scored.slice(0, 4).map((s) => s.product);

  // Build coherent budget-respecting outfit bundle when relevant
  let outfitBundle: typeof topMatches = [];
  if (mergedParsed.outfitRequested || anchorProduct) {
    const pool = anchorProduct ? [anchorProduct, ...scored.map((s) => s.product)] : scored.map((s) => s.product);
    const chosen: typeof topMatches = [];
    let spent = 0;
    const budgetCap = targetBudget || 12000;

    const addSlot = (pred: (p: (typeof pool)[number]) => boolean) => {
      const fitMatch = pool.find(
        (p) =>
          !chosen.some((x) => x.id === p.id) &&
          pred(p) &&
          (spent + p.basePrice <= budgetCap || chosen.length === 0)
      );
      if (fitMatch) {
        chosen.push(fitMatch);
        spent += fitMatch.basePrice;
      }
    };

    if (anchorProduct) addSlot((p) => p.id === anchorProduct.id);
    addSlot((p) => !isBottomGarment(p.title) && !isOuterwearGarment(p.title));
    addSlot((p) => isBottomGarment(p.title));
    addSlot((p) => isOuterwearGarment(p.title));
    if (chosen.length < 2) {
      addSlot(() => true);
    }
    outfitBundle = chosen.slice(0, 3);
  }

  let replyText = "";
  let usedProvider = "CATALOG_ENGINE";
  const usedModel = settings.aiModel || "gemini-2.5-flash";

  if (settings.aiProvider === "GEMINI" && isGeminiConfigured() && topMatches.length > 0) {
    try {
      const catalogContext = topMatches
        .map(
          (p) =>
            `- ${p.title} (slug: ${p.slug}, price: ₹${p.basePrice}, gender: ${p.gender}, sizes: ${p.inStockSizeCodes.join(",")}, colors: ${p.colors.map((c) => c.name).join("/")}, stock: ${p.availableStock})`
        )
        .join("\n");

      const conversationSnippet =
        priorUserText.length > 0 ? `\nPrior context: "${priorUserText.slice(0, 240)}"` : "";

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(usedModel)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY!)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `You are Thrift Culture India's minimalist fashion stylist ("Buy • Wear • Repeat"). Recommend an outfit using ONLY these real in-stock items (never invent prices or products):\n${catalogContext}\n${conversationSnippet}\nCurrent request: "${params.message}"${targetBudget ? ` (Budget: ₹${targetBudget})` : ""}${targetOccasion ? ` (Occasion: ${targetOccasion})` : ""}${targetSize ? ` (Size: ${targetSize})` : ""}. Keep response helpful and concise (3-4 sentences).`,
                  },
                ],
              },
            ],
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          replyText = text.trim();
          usedProvider = "GEMINI_API";
        }
      }
    } catch {
      // Fallback to grounded deterministic copy below
    }
  }

  if (!replyText) {
    const budgetNote = targetBudget ? ` within ₹${targetBudget.toLocaleString("en-IN")}` : "";
    const occNote = targetOccasion ? ` for ${targetOccasion}` : "";
    const sizeNote = targetSize ? ` in size ${targetSize}` : "";
    const totalOutfit =
      outfitBundle.length >= 2
        ? outfitBundle.reduce((s, p) => s + p.basePrice, 0)
        : topMatches.slice(0, 2).reduce((s, p) => s + p.basePrice, 0);

    replyText =
      topMatches.length > 0
        ? `Curated ${topMatches.length} in-stock Thrift Culture pieces${occNote}${budgetNote}${sizeNote}. Pair ${topMatches[0].title} (₹${topMatches[0].basePrice.toLocaleString("en-IN")})${topMatches[1] ? ` with ${topMatches[1].title} (₹${topMatches[1].basePrice.toLocaleString("en-IN")}) for a ₹${totalOutfit.toLocaleString("en-IN")} coordinated look` : ""}.`
        : "No exact catalog match found under that filter—showing our closest available studio silhouettes.";
  }

  await logAiUsage({
    userId: params.userId,
    feature: "STYLIST",
    provider: usedProvider,
    model: usedProvider === "GEMINI_API" ? usedModel : "RULE_RANKER",
    latencyMs: Date.now() - startMs,
    success: true,
    resultsCount: topMatches.length,
  });

  return {
    provider: usedProvider,
    model: usedProvider === "GEMINI_API" ? usedModel : "RULE_RANKER",
    reply: replyText,
    parsedIntent: mergedParsed,
    recommendations: topMatches,
    outfitBundle:
      outfitBundle.length > 0
        ? {
            items: outfitBundle,
            totalPrice: outfitBundle.reduce((s, p) => s + p.basePrice, 0),
          }
        : null,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]);

export async function runVisualSearch(params: {
  dominantHex?: string;
  keywords?: string;
  imageBase64?: string;
  mimeType?: string;
  category?: string;
  gender?: string;
  size?: string;
  maxPrice?: number;
  inStockOnly?: boolean;
  userId?: string | null;
}) {
  const startMs = Date.now();
  const settings = await getSystemSettings();
  if (!settings.visualSearchEnabled) {
    await logAiUsage({
      userId: params.userId,
      feature: "VISUAL_SEARCH",
      provider: "DISABLED",
      model: settings.aiModel,
      latencyMs: Date.now() - startMs,
      success: false,
      errorMessage: "Visual search disabled in Admin settings",
      resultsCount: 0,
    });
    throw new Error("Visual Search is temporarily disabled by store administrators.");
  }

  if (params.mimeType && !ALLOWED_IMAGE_MIME.has(params.mimeType.toLowerCase())) {
    throw new Error("Unsupported image format. Please upload JPEG, PNG, WebP, or GIF.");
  }

  let catalog = await loadGroundedCatalog();
  if (catalog.some((p) => !p.visualAttributesJson)) {
    await reindexVisualCatalog();
    catalog = await loadGroundedCatalog();
  }

  let pool = params.inStockOnly === false ? catalog : catalog.filter((p) => p.availableStock > 0);
  if (params.category) {
    pool = pool.filter((p) => p.category.slug.toLowerCase() === params.category!.toLowerCase());
  }
  if (params.gender) {
    pool = pool.filter(
      (p) => p.gender === params.gender!.toUpperCase() || p.gender === "UNISEX"
    );
  }
  if (params.size) {
    pool = pool.filter((p) => p.inStockSizeCodes.includes(params.size!.toUpperCase()));
  }
  if (params.maxPrice && params.maxPrice > 0) {
    pool = pool.filter((p) => p.basePrice <= params.maxPrice!);
  }

  let inferredTerms = (params.keywords || "").toLowerCase();
  let detectedSummary = params.dominantHex
    ? `Matched garment palette & silhouette near ${params.dominantHex.toUpperCase()}`
    : "Visual catalog similarity match";
  let usedProvider = "CATALOG_INDEX_VECTOR";

  if (
    settings.aiEnabled &&
    settings.aiProvider === "GEMINI" &&
    isGeminiConfigured() &&
    params.imageBase64 &&
    params.mimeType
  ) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.aiModel || "gemini-2.5-flash")}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY!)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: "Identify the garment attributes in 8-12 comma-separated keywords (category, type, color, pattern, fabric, style, gender). Example: blazer, ivory, linen, solid, minimalist, tailored, women.",
                  },
                  {
                    inlineData: {
                      mimeType: params.mimeType,
                      data: params.imageBase64,
                    },
                  },
                ],
              },
            ],
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          inferredTerms = `${inferredTerms} ${text.toLowerCase()}`;
          detectedSummary = `Vision attributes detected: ${text.trim()}`;
          usedProvider = "GEMINI_VISION";
        }
      }
    } catch {
      // Fall back transparently to indexed palette + token similarity
    }
  }

  const tokens = inferredTerms
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const scored = pool.map((p) => {
    let score = 0;
    let parsedVis: { tokens?: string[] } = {};
    try {
      if (p.visualAttributesJson) parsedVis = JSON.parse(p.visualAttributesJson);
    } catch {}

    const indexedTokens = (parsedVis.tokens || []).join(" ");
    const text = `${p.title} ${p.description} ${p.gender} ${p.category.name} ${indexedTokens} ${p.colors.map((c) => c.name).join(" ")}`.toLowerCase();

    for (const t of tokens) {
      if (text.includes(t)) score += 22;
    }
    if (params.dominantHex && /^#[0-9a-fA-F]{6}$/.test(params.dominantHex) && p.colors.length > 0) {
      const minDist = Math.min(...p.colors.map((c) => colorDistance(params.dominantHex!, c.hexCode)));
      score += Math.max(0, Math.round((280 - minDist) / 4));
    }

    const similarityPercent = Math.min(99, Math.max(48, Math.round(45 + Math.min(54, score * 0.6))));
    return {
      product: {
        ...p,
        similarityPercent,
      },
      score,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const matches = scored.slice(0, 8).map((s) => s.product);

  await logAiUsage({
    userId: params.userId,
    feature: "VISUAL_SEARCH",
    provider: usedProvider,
    model: usedProvider === "GEMINI_VISION" ? settings.aiModel : "INDEX_COLOR_MATCH",
    latencyMs: Date.now() - startMs,
    success: true,
    resultsCount: matches.length,
  });

  return {
    provider: usedProvider,
    model: usedProvider === "GEMINI_VISION" ? settings.aiModel : "INDEX_COLOR_MATCH",
    summary: detectedSummary,
    detectedKeywords: tokens.slice(0, 10),
    matches,
  };
}

export async function getPersonalizedRecommendations(params: {
  userId?: string | null;
  sessionId?: string | null;
  limit?: number;
}) {
  const limit = params.limit || 6;
  const settings = await getSystemSettings();
  const catalog = await loadGroundedCatalog();
  const inStock = catalog.filter((p) => p.availableStock > 0);

  let userPersonalizationAllowed = settings.personalizationEnabled;
  let storedPrefs: {
    preferredCategories?: string[];
    preferredColors?: string[];
    preferredSizes?: string[];
  } = {};

  if (params.userId) {
    const userRow = await prisma.user.findUnique({
      where: { id: params.userId },
      select: { personalizationEnabled: true, analyticsConsent: true, preferencesJson: true },
    });
    if (userRow && (!userRow.personalizationEnabled || !userRow.analyticsConsent)) {
      userPersonalizationAllowed = false;
    }
    if (userRow?.preferencesJson) {
      try {
        storedPrefs = JSON.parse(userRow.preferencesJson);
      } catch {}
    }
  }

  // Fallback non-personalized trending feed if user/admin disabled personalization
  if (!userPersonalizationAllowed) {
    const popular = [...inStock]
      .sort((a, b) => (b.isTrending ? 10 : 0) + b.ratingAvg - ((a.isTrending ? 10 : 0) + a.ratingAvg))
      .slice(0, limit);
    return {
      personalized: false,
      preferences: storedPrefs,
      products: popular,
      sections: {
        recommendedForYou: popular.slice(0, 4),
        basedOnBrowsing: [],
        similarToWishlist: [],
        trendingInCategory: inStock.filter((p) => p.isTrending).slice(0, 4),
        newArrivalsMatchingPrefs: inStock.filter((p) => p.isNewArrival).slice(0, 4),
        personalizedDeals: inStock.filter((p) => p.discountPercent > 0).slice(0, 4),
        continueShopping: [],
      },
    };
  }

  const preferredGenders = new Set<string>();
  const preferredCategories = new Set<string>(storedPrefs.preferredCategories || []);
  const preferredColors = new Set<string>((storedPrefs.preferredColors || []).map((c) => c.toLowerCase()));
  const preferredSizes = new Set<string>((storedPrefs.preferredSizes || []).map((s) => s.toUpperCase()));
  const seenIds = new Set<string>();
  const purchasedCategoryIds = new Set<string>();
  const searchTerms: string[] = [];

  const recentProducts: typeof inStock = [];
  const wishlistProducts: typeof inStock = [];

  if (params.userId || params.sessionId) {
    const [recent, wishlist, pastOrders, recentSearches] = await Promise.all([
      prisma.recentlyViewed.findMany({
        where: params.userId ? { userId: params.userId } : { sessionId: params.sessionId || "" },
        orderBy: { viewedAt: "desc" },
        take: 10,
        include: { product: true },
      }),
      params.userId
        ? prisma.wishlist.findMany({
            where: { userId: params.userId },
            include: { product: { include: { category: true } } },
          })
        : Promise.resolve([]),
      params.userId
        ? prisma.orderItem.findMany({
            where: { order: { userId: params.userId, status: { not: "CANCELLED" } } },
            take: 12,
            include: { product: { select: { categoryId: true, gender: true } } },
          })
        : Promise.resolve([]),
      params.userId
        ? prisma.searchLog.findMany({
            where: { userId: params.userId },
            orderBy: { createdAt: "desc" },
            take: 8,
          })
        : Promise.resolve([]),
    ]);

    for (const r of recent) {
      preferredGenders.add(r.product.gender);
      preferredCategories.add(r.product.categoryId);
      seenIds.add(r.product.id);
      const match = inStock.find((p) => p.id === r.product.id);
      if (match) recentProducts.push(match);
    }
    for (const w of wishlist) {
      preferredGenders.add(w.product.gender);
      preferredCategories.add(w.product.categoryId);
      const match = inStock.find((p) => p.id === w.product.id);
      if (match) wishlistProducts.push(match);
    }
    for (const oi of pastOrders) {
      if (oi.product) {
        purchasedCategoryIds.add(oi.product.categoryId);
        preferredGenders.add(oi.product.gender);
      }
    }
    for (const sq of recentSearches) {
      searchTerms.push(sq.query.toLowerCase());
    }
  }

  const ranked = inStock.map((p) => {
    let score = (p.isTrending ? 12 : 0) + (p.isNewArrival ? 8 : 0) + p.ratingAvg * 2;
    if (preferredGenders.has(p.gender)) score += 20;
    if (preferredCategories.has(p.categoryId) || preferredCategories.has(p.category.slug)) score += 18;
    if (purchasedCategoryIds.has(p.categoryId)) score += 14;
    if (p.colors.some((c) => preferredColors.has(c.name.toLowerCase()))) score += 12;
    if (p.inStockSizeCodes.some((s) => preferredSizes.has(s))) score += 10;
    for (const q of searchTerms) {
      if (`${p.title} ${p.category.name}`.toLowerCase().includes(q)) score += 14;
    }
    if (seenIds.has(p.id)) score -= 4;
    return { product: p, score };
  });

  ranked.sort((a, b) => b.score - a.score);
  const topList = ranked.slice(0, limit).map((r) => r.product);

  const wishlistCategoryIds = new Set(wishlistProducts.map((w) => w.categoryId));
  const wishlistIdsSet = new Set(wishlistProducts.map((w) => w.id));

  return {
    personalized: true,
    preferences: storedPrefs,
    products: topList,
    sections: {
      recommendedForYou: topList.slice(0, 6),
      basedOnBrowsing:
        recentProducts.length > 0
          ? inStock
              .filter(
                (p) =>
                  !seenIds.has(p.id) &&
                  (recentProducts.some((rp) => rp.categoryId === p.categoryId || rp.gender === p.gender))
              )
              .slice(0, 4)
          : topList.slice(0, 4),
      similarToWishlist:
        wishlistProducts.length > 0
          ? inStock
              .filter((p) => !wishlistIdsSet.has(p.id) && wishlistCategoryIds.has(p.categoryId))
              .slice(0, 4)
          : [],
      trendingInCategory: inStock.filter((p) => p.isTrending).slice(0, 4),
      newArrivalsMatchingPrefs: ranked
        .map((r) => r.product)
        .filter((p) => p.isNewArrival)
        .slice(0, 4),
      personalizedDeals: ranked
        .map((r) => r.product)
        .filter((p) => p.discountPercent > 0)
        .slice(0, 4),
      continueShopping: recentProducts.slice(0, 4),
    },
  };
}

export async function getCompleteTheLook(productId: string) {
  const target = await prisma.product.findUnique({
    where: { id: productId },
    include: { lookbookItems: { include: { lookbook: { include: { items: true } } } } },
  });
  if (!target) return [];

  const catalog = await loadGroundedCatalog();
  const lookbookProdIds = new Set<string>();
  for (const li of target.lookbookItems) {
    for (const co of li.lookbook.items) {
      if (co.productId !== productId) lookbookProdIds.add(co.productId);
    }
  }

  const candidates = catalog.filter((p) => p.id !== productId && p.availableStock > 0);
  const ranked = candidates.map((p) => {
    let score = 0;
    if (lookbookProdIds.has(p.id)) score += 50;
    if (p.gender === target.gender || p.gender === "UNISEX") score += 15;
    if (p.categoryId !== target.categoryId) score += 10;
    if (!p.slug.includes(target.slug.split("-").pop() || "---")) score += 8;
    return { product: p, score };
  });

  ranked.sort((a, b) => b.score - a.score);
  return ranked.slice(0, 3).map((r) => r.product);
}
