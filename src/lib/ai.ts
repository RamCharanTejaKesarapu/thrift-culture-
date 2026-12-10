import { prisma } from "./prisma";

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export interface ParsedIntent {
  keywords: string[];
  gender?: "WOMEN" | "MEN" | "KIDS" | "UNISEX";
  maxBudget?: number;
  minBudget?: number;
  occasion?: string;
  colorTokens: string[];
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
  "travel",
  "winter",
  "school",
  "play",
  "weekend",
];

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

  const underMatch = text.match(/(?:under|below|less than|max|budget)\s*₹?\s*(\d{3,5})/);
  if (underMatch) {
    intent.maxBudget = Number(underMatch[1]);
  }
  const aboveMatch = text.match(/(?:above|over|min|from)\s*₹?\s*(\d{3,5})/);
  if (aboveMatch) {
    intent.minBudget = Number(aboveMatch[1]);
  }

  for (const occ of KNOWN_OCCASIONS) {
    if (text.includes(occ)) {
      intent.occasion = occ === "office" || occ === "work" ? "workwear" : occ;
      break;
    }
  }

  for (const clr of KNOWN_COLORS) {
    if (text.includes(clr)) intent.colorTokens.push(clr);
  }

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
    "outfit",
    "look",
    "something",
    "wear",
    "budget",
    "inr",
    "rs",
    "rupees",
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
    return {
      ...p,
      availableStock: stock,
      colors,
      sizes,
    };
  });
}

export async function runStylistQuery(params: {
  message: string;
  budget?: number;
  occasion?: string;
  gender?: string;
}) {
  const catalog = await loadGroundedCatalog();
  const inStock = catalog.filter((p) => p.availableStock > 0);
  const parsed = parseNaturalLanguageQuery(params.message);

  const targetBudget = params.budget || parsed.maxBudget;
  const targetGender = (params.gender || parsed.gender || "").toUpperCase();
  const targetOccasion = (params.occasion || parsed.occasion || "").toLowerCase();

  const scored = inStock.map((p) => {
    let score = 0;
    const haystack = `${p.title} ${p.description} ${p.category.name} ${p.collectionTag || ""} ${p.occasionTags || ""} ${p.colors.map((c) => c.name).join(" ")}`.toLowerCase();

    if (targetGender && (p.gender === targetGender || p.gender === "UNISEX")) {
      score += 18;
    } else if (targetGender && p.gender !== targetGender) {
      score -= 20;
    }

    if (targetBudget) {
      if (p.basePrice <= targetBudget) score += 16;
      else score -= 35;
    }

    if (targetOccasion && haystack.includes(targetOccasion)) {
      score += 20;
    }

    for (const kw of parsed.keywords) {
      if (haystack.includes(kw)) score += 12;
    }
    for (const clr of parsed.colorTokens) {
      if (haystack.includes(clr)) score += 15;
    }

    if (p.isTrending) score += 4;
    if (p.isNewArrival) score += 3;

    return { product: p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const topMatches = scored.slice(0, 4).map((s) => s.product);

  // Also try Gemini API if configured for rich styling copy (strictly grounded to topMatches)
  let replyText = "";
  if (isGeminiConfigured() && topMatches.length > 0) {
    try {
      const catalogContext = topMatches
        .map(
          (p) =>
            `- ${p.title} (slug: ${p.slug}, price: ₹${p.basePrice}, gender: ${p.gender}, colors: ${p.colors.map((c) => c.name).join("/")}, stock: ${p.availableStock})`
        )
        .join("\n");
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY!)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `You are Thrift Culture India's minimalist fashion stylist ("Buy • Wear • Repeat"). Recommend an outfit using ONLY these real in-stock items (never invent prices or products):\n${catalogContext}\n\nCustomer request: "${params.message}"${targetBudget ? ` (Budget: ₹${targetBudget})` : ""}${targetOccasion ? ` (Occasion: ${targetOccasion})` : ""}. Keep response concise (3-4 sentences).`,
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
        if (text) replyText = text.trim();
      }
    } catch {
      // Fallback to grounded deterministic copy below
    }
  }

  if (!replyText) {
    const budgetNote = targetBudget ? ` under ₹${targetBudget.toLocaleString("en-IN")}` : "";
    const occNote = targetOccasion ? ` for ${targetOccasion}` : "";
    const totalOutfit = topMatches.slice(0, 2).reduce((s, p) => s + p.basePrice, 0);
    replyText =
      topMatches.length > 0
        ? `Curated ${topMatches.length} in-stock Thrift Culture pieces${occNote}${budgetNote}. Pair ${topMatches[0].title} (₹${topMatches[0].basePrice.toLocaleString("en-IN")})${topMatches[1] ? ` with ${topMatches[1].title} (₹${topMatches[1].basePrice.toLocaleString("en-IN")}) for a ₹${totalOutfit.toLocaleString("en-IN")} complete look` : ""}.`
        : "No exact stock matched that budget filter—showing our closest available minimalist silhouettes.";
  }

  return {
    provider: isGeminiConfigured() ? "GEMINI_API" : "CATALOG_ENGINE",
    reply: replyText,
    parsedIntent: parsed,
    recommendations: topMatches,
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

export async function runVisualSearch(params: {
  dominantHex?: string;
  keywords?: string;
  imageBase64?: string;
  mimeType?: string;
}) {
  const catalog = await loadGroundedCatalog();
  const inStock = catalog.filter((p) => p.availableStock > 0);

  let inferredTerms = (params.keywords || "").toLowerCase();
  let detectedSummary = params.dominantHex
    ? `Matched garment palette near ${params.dominantHex.toUpperCase()}`
    : "Visual catalog similarity";

  if (isGeminiConfigured() && params.imageBase64 && params.mimeType) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY!)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: "Identify the clothing item in 8-12 comma-separated keywords (garment type, color, fabric, gender, fit). Example: blazer, ivory, linen, women, oversized.",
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
          detectedSummary = `Gemini Vision detected: ${text.trim()}`;
        }
      }
    } catch {
      // Fallback to dominant color matching
    }
  }

  const tokens = inferredTerms
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const scored = inStock.map((p) => {
    let score = 0;
    const text = `${p.title} ${p.description} ${p.gender} ${p.category.name} ${p.colors.map((c) => c.name).join(" ")}`.toLowerCase();
    for (const t of tokens) {
      if (text.includes(t)) score += 20;
    }
    if (params.dominantHex && /^#[0-9a-fA-F]{6}$/.test(params.dominantHex)) {
      const minDist = Math.min(
        ...p.colors.map((c) => colorDistance(params.dominantHex!, c.hexCode))
      );
      // Max RGB distance is ~441; closer colors get higher boost
      score += Math.max(0, Math.round((250 - minDist) / 5));
    }
    return { product: p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return {
    provider: isGeminiConfigured() ? "GEMINI_VISION" : "COLOR_PALETTE_ENGINE",
    summary: detectedSummary,
    matches: scored.slice(0, 6).map((s) => s.product),
  };
}

export async function getPersonalizedRecommendations(params: {
  userId?: string | null;
  sessionId?: string | null;
  limit?: number;
}) {
  const limit = params.limit || 6;
  const catalog = await loadGroundedCatalog();
  const inStock = catalog.filter((p) => p.availableStock > 0);

  const preferredGenders = new Set<string>();
  const preferredCategories = new Set<string>();
  const seenIds = new Set<string>();

  if (params.userId || params.sessionId) {
    const [recent, wishlist] = await Promise.all([
      prisma.recentlyViewed.findMany({
        where: params.userId
          ? { userId: params.userId }
          : { sessionId: params.sessionId || "" },
        orderBy: { viewedAt: "desc" },
        take: 10,
        include: { product: true },
      }),
      params.userId
        ? prisma.wishlist.findMany({
            where: { userId: params.userId },
            include: { product: true },
          })
        : Promise.resolve([]),
    ]);

    for (const r of recent) {
      preferredGenders.add(r.product.gender);
      preferredCategories.add(r.product.categoryId);
      seenIds.add(r.product.id);
    }
    for (const w of wishlist) {
      preferredGenders.add(w.product.gender);
      preferredCategories.add(w.product.categoryId);
    }
  }

  const ranked = inStock.map((p) => {
    let score = (p.isTrending ? 12 : 0) + (p.isNewArrival ? 8 : 0) + p.ratingAvg * 2;
    if (preferredGenders.has(p.gender)) score += 20;
    if (preferredCategories.has(p.categoryId)) score += 15;
    if (seenIds.has(p.id)) score -= 5; // Favor fresh discovery
    return { product: p, score };
  });

  ranked.sort((a, b) => b.score - a.score);
  return ranked.slice(0, limit).map((r) => r.product);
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

  const candidates = catalog.filter(
    (p) => p.id !== productId && p.availableStock > 0
  );

  const ranked = candidates.map((p) => {
    let score = 0;
    if (lookbookProdIds.has(p.id)) score += 50;
    if (p.gender === target.gender || p.gender === "UNISEX") score += 15;
    // Prefer complementary silhouettes (e.g. blazer + dress/denim, shirt + jeans)
    if (p.categoryId !== target.categoryId) score += 10;
    if (!p.slug.includes(target.slug.split("-").pop() || "---")) score += 8;
    return { product: p, score };
  });

  ranked.sort((a, b) => b.score - a.score);
  return ranked.slice(0, 3).map((r) => r.product);
}
