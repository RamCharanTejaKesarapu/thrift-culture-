import { PrismaClient, LoyaltyTier } from "@prisma/client";

const defaultPrisma = new PrismaClient();

const DEFAULT_MEASUREMENTS_APPAREL = JSON.stringify({
  unit: "inches",
  rows: [
    { size: "XS", chest: "36", shoulder: "17.5", length: "26.0" },
    { size: "S", chest: "38", shoulder: "18.5", length: "27.0" },
    { size: "M", chest: "40", shoulder: "19.5", length: "28.0" },
    { size: "L", chest: "42", shoulder: "20.5", length: "29.0" },
    { size: "XL", chest: "44", shoulder: "21.5", length: "30.0" },
  ],
});

const DEFAULT_MEASUREMENTS_DENIM = JSON.stringify({
  unit: "inches",
  rows: [
    { size: "28", waist: "28", hip: "37", inseam: "30.5" },
    { size: "30", waist: "30", hip: "39", inseam: "31.0" },
    { size: "32", waist: "32", hip: "41", inseam: "31.5" },
    { size: "34", waist: "34", hip: "43", inseam: "32.0" },
  ],
});

const DEFAULT_MEASUREMENTS_KIDS = JSON.stringify({
  unit: "inches",
  rows: [
    { size: "4-6Y", chest: "25", waist: "22", length: "18.5" },
    { size: "7-9Y", chest: "28", waist: "24", length: "21.0" },
    { size: "10-12Y", chest: "31", waist: "26", length: "23.5" },
  ],
});

export async function seedAdvancedFeatures(prisma: PrismaClient = defaultPrisma) {
  console.log("Seeding Thrift Culture advanced features...");

  // 1. Enrich products with barcodes, modelInfo, measurementJson, occasionTags
  const products = await prisma.product.findMany({
    orderBy: { createdAt: "asc" },
    include: { variants: true },
  });

  const occasionPresets: Record<string, { model: string; occasions: string }> = {
    "heavyweight-boxy-fleece-sweatshirt": {
      model: "Model is 6'0\" (183 cm) and wears size L",
      occasions: "casual,college,streetwear,travel,winter",
    },
    "cropped-charcoal-wool-zip-jacket": {
      model: "Model is 6'1\" (185 cm) and wears size M",
      occasions: "evening,workwear,streetwear,winter,date",
    },
    "vintage-wash-straight-denim-jeans": {
      model: "Model is 5'11\" (180 cm) and wears waist 32",
      occasions: "casual,college,weekend,travel,everyday",
    },
    "ivory-tailored-oversized-linen-blazer": {
      model: "Model is 5'8\" (173 cm) and wears size S",
      occasions: "workwear,formal,brunch,evening,wedding",
    },
    "matte-black-ribbed-knit-midi-dress": {
      model: "Model is 5'7\" (170 cm) and wears size S",
      occasions: "evening,date,party,cocktail,dinner",
    },
    "warm-cream-cable-knit-pullover": {
      model: "Model is 5'8\" (173 cm) and wears size M",
      occasions: "casual,winter,weekend,travel,cozy",
    },
    "cobalt-striped-relaxed-oxford-shirt": {
      model: "Model is 5'11\" (180 cm) and wears size M",
      occasions: "workwear,smart-casual,brunch,college",
    },
    "kids-organic-sage-zip-up-hoodie": {
      model: "Model is 4'4\" (132 cm) and wears size 7-9Y",
      occasions: "kids,school,play,travel,casual",
    },
    "kids-relaxed-vintage-wash-denim": {
      model: "Model is 4'5\" (135 cm) and wears size 7-9Y",
      occasions: "kids,weekend,play,casual",
    },
  };

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const preset = occasionPresets[p.slug];
    const barcode = p.barcode || `890100010${String(i + 1).padStart(3, "0")}`;
    const measurements =
      p.gender === "KIDS"
        ? DEFAULT_MEASUREMENTS_KIDS
        : p.slug.includes("denim")
          ? DEFAULT_MEASUREMENTS_DENIM
          : DEFAULT_MEASUREMENTS_APPAREL;

    await prisma.product.update({
      where: { id: p.id },
      data: {
        barcode,
        modelInfo:
          p.modelInfo ||
          preset?.model ||
          "Model is 5'10\" (178 cm) and wears size M",
        measurementJson: p.measurementJson || measurements,
        occasionTags:
          p.occasionTags || preset?.occasions || "casual,everyday,streetwear",
      },
    });
  }

  // 2. Seed Fit Feedback on existing reviews
  await prisma.review.updateMany({
    where: { fitFeedback: null },
    data: { fitFeedback: "TRUE_TO_SIZE" },
  });

  // 3. Flagship Stores & Omnichannel Store Inventory
  const storeDefs = [
    {
      name: "Thrift Culture — Kala Ghoda Flagship",
      slug: "mumbai-kala-ghoda",
      city: "Mumbai",
      state: "Maharashtra",
      address: "14 Rope Walk Lane, Kala Ghoda Design District, Fort",
      postalCode: "400001",
      phone: "+91 22 4890 1122",
      email: "kalaghoda@thriftculture.in",
      openingHours: "Mon–Sun: 11:00 AM – 9:00 PM",
      latitude: 18.9281,
      longitude: 72.8323,
      features: "Click & Collect (2-Hr Ready),Alterations Bar,Archive Drop Lounge,In-Store Stylist",
    },
    {
      name: "Thrift Culture — Indiranagar 100ft Studio",
      slug: "bengaluru-indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      address: "742 100 Feet Road, HAL 2nd Stage, Indiranagar",
      postalCode: "560038",
      phone: "+91 80 4123 9988",
      email: "indiranagar@thriftculture.in",
      openingHours: "Mon–Sun: 10:30 AM – 9:30 PM",
      latitude: 12.9784,
      longitude: 77.6408,
      features: "Click & Collect (2-Hr Ready),Denim Repair Station,Returns Desk",
    },
    {
      name: "Thrift Culture — Khan Market Atelier",
      slug: "delhi-khan-market",
      city: "New Delhi",
      state: "Delhi",
      address: "Shop 38B, Middle Lane, Khan Market",
      postalCode: "110003",
      phone: "+91 11 4355 7766",
      email: "khanmarket@thriftculture.in",
      openingHours: "Mon–Sun: 11:00 AM – 8:30 PM",
      latitude: 28.6001,
      longitude: 77.227,
      features: "Click & Collect (2-Hr Ready),Personal Styling Suite,Gift Wrapping Bar",
    },
    {
      name: "Thrift Culture — Jubilee Hills Concept",
      slug: "hyderabad-jubilee-hills",
      city: "Hyderabad",
      state: "Telangana",
      address: "Plot 412, Road No. 36, Jubilee Hills",
      postalCode: "500033",
      phone: "+91 40 4411 2233",
      email: "jubileehills@thriftculture.in",
      openingHours: "Mon–Sun: 11:00 AM – 9:30 PM",
      latitude: 17.4326,
      longitude: 78.4071,
      features: "Click & Collect (2-Hr Ready),Kids Capsule Corner,Returns Desk",
    },
  ];

  const createdStores = [];
  for (const s of storeDefs) {
    const rec = await prisma.store.upsert({
      where: { slug: s.slug },
      update: s,
      create: s,
    });
    createdStores.push(rec);
  }

  for (let si = 0; si < createdStores.length; si++) {
    const store = createdStores[si];
    for (const p of products) {
      for (let vi = 0; vi < p.variants.length; vi++) {
        const v = p.variants[vi];
        const qty = (vi + si) % 5 === 0 ? 0 : ((vi * 3 + si * 2) % 8) + 2;
        await prisma.storeInventory.upsert({
          where: { storeId_variantId: { storeId: store.id, variantId: v.id } },
          update: {},
          create: {
            storeId: store.id,
            variantId: v.id,
            quantity: qty,
          },
        });
      }
    }
  }

  // 4. Editorial Lookbooks & Shop-the-Look
  const prodBySlug = new Map(products.map((p) => [p.slug, p]));
  const lookbooks = [
    {
      title: "Monochrome Archive Edit",
      slug: "monochrome-archive-edit",
      subtitle: "Structured wool outerwear paired with vintage eco-washed denim.",
      occasion: "Streetwear & Evening",
      coverImageUrl: "/images/hero-streetwear.jpg",
      sortOrder: 1,
      slugs: [
        "cropped-charcoal-wool-zip-jacket",
        "vintage-wash-straight-denim-jeans",
        "heavyweight-boxy-fleece-sweatshirt",
      ],
    },
    {
      title: "Tailored Linen Capsule",
      slug: "tailored-linen-capsule",
      subtitle: "Architectural warm ivory tailoring balanced with matte black rib.",
      occasion: "Workwear & Gallery",
      coverImageUrl: "/images/hero-womens.jpg",
      sortOrder: 2,
      slugs: [
        "ivory-tailored-oversized-linen-blazer",
        "matte-black-ribbed-knit-midi-dress",
        "warm-cream-cable-knit-pullover",
      ],
    },
    {
      title: "Weekend Layering & Mini",
      slug: "weekend-layering-mini",
      subtitle: "Effortless studio shirting, heavyweight fleece, and organic kids essentials.",
      occasion: "Weekend & Family",
      coverImageUrl: "/images/prod-striped-shirt.jpg",
      sortOrder: 3,
      slugs: [
        "cobalt-striped-relaxed-oxford-shirt",
        "kids-organic-sage-zip-up-hoodie",
        "kids-relaxed-vintage-wash-denim",
      ],
    },
  ];

  for (const lb of lookbooks) {
    const rec = await prisma.lookbook.upsert({
      where: { slug: lb.slug },
      update: {
        title: lb.title,
        subtitle: lb.subtitle,
        occasion: lb.occasion,
        coverImageUrl: lb.coverImageUrl,
        sortOrder: lb.sortOrder,
      },
      create: {
        title: lb.title,
        slug: lb.slug,
        subtitle: lb.subtitle,
        occasion: lb.occasion,
        coverImageUrl: lb.coverImageUrl,
        sortOrder: lb.sortOrder,
      },
    });
    for (let idx = 0; idx < lb.slugs.length; idx++) {
      const targetProd = prodBySlug.get(lb.slugs[idx]);
      if (targetProd) {
        await prisma.lookbookItem.upsert({
          where: {
            lookbookId_productId: { lookbookId: rec.id, productId: targetProd.id },
          },
          update: {},
          create: {
            lookbookId: rec.id,
            productId: targetProd.id,
            note: `Look piece #${idx + 1}`,
            sortOrder: idx,
          },
        });
      }
    }
  }

  // 5. Loyalty Accounts & Notification Preferences for seeded users
  const customer = await prisma.user.findUnique({
    where: { email: "aanya@thriftculture.in" },
  });
  if (customer) {
    const acc = await prisma.loyaltyAccount.upsert({
      where: { userId: customer.id },
      update: {},
      create: {
        userId: customer.id,
        tier: LoyaltyTier.SILVER,
        pointsBalance: 650,
        lifetimePoints: 650,
        referralCode: "AANYA250",
      },
    });

    await prisma.loyaltyTransaction.upsert({
      where: { referenceId: "SEED-WELCOME-AANYA" },
      update: {},
      create: {
        accountId: acc.id,
        type: "EARN_PURCHASE",
        points: 650,
        description: "Welcome & Silver Tier order reward (TC-2026-1001)",
        referenceId: "SEED-WELCOME-AANYA",
      },
    });

    await prisma.notificationPreference.upsert({
      where: { userId: customer.id },
      update: {},
      create: {
        userId: customer.id,
        emailMarketing: true,
        backInStock: true,
        priceDrops: true,
        orderUpdates: true,
        pushEnabled: false,
      },
    });
  }

  const admin = await prisma.user.findUnique({
    where: { email: process.env.ADMIN_SEED_EMAIL || "admin@thriftculture.in" },
  });
  if (admin) {
    await prisma.loyaltyAccount.upsert({
      where: { userId: admin.id },
      update: {},
      create: {
        userId: admin.id,
        tier: LoyaltyTier.OBSIDIAN,
        pointsBalance: 2500,
        lifetimePoints: 2500,
        referralCode: "FOUNDER500",
      },
    });
  }

  // 6. Demo Digital Gift Card
  const gc = await prisma.giftCard.upsert({
    where: { code: "TC-GIFT-2026-1000" },
    update: {},
    create: {
      code: "TC-GIFT-2026-1000",
      initialBalance: 1500,
      currentBalance: 1500,
      currency: "INR",
      recipientEmail: "aanya@thriftculture.in",
      recipientName: "Aanya Sharma",
      senderName: "Thrift Culture Studio",
      message: "Enjoy curated circular fashion — Buy • Wear • Repeat.",
      purchasedById: admin?.id ?? null,
    },
  });
  const gcTxCount = await prisma.giftCardTransaction.count({
    where: { giftCardId: gc.id },
  });
  if (gcTxCount === 0) {
    await prisma.giftCardTransaction.create({
      data: {
        giftCardId: gc.id,
        type: "ISSUE",
        amount: 1500,
        balanceAfter: 1500,
      },
    });
  }

  // 7. Active A/B Experiment
  await prisma.experiment.upsert({
    where: { key: "homepage_rec_layout" },
    update: {},
    create: {
      key: "homepage_rec_layout",
      name: "Homepage Personalized Recommendations Layout",
      description: "Tests 4-column studio grid vs editorial styled-for-you spotlight.",
      variantsJson: JSON.stringify(["control_grid", "editorial_personalized"]),
      trafficSplit: 50,
      isActive: true,
    },
  });

  // 8. Popular Searches & Baseline Analytics Events (only if empty)
  const searchCount = await prisma.searchLog.count();
  if (searchCount === 0) {
    await prisma.searchLog.createMany({
      data: [
        { query: "linen blazer", resultsCount: 2 },
        { query: "oversized sweatshirt", resultsCount: 2 },
        { query: "denim jeans", resultsCount: 2 },
        { query: "wool jacket", resultsCount: 2 },
        { query: "midi dress", resultsCount: 1 },
        { query: "kids hoodie", resultsCount: 1 },
      ],
    });
  }

  const eventCount = await prisma.analyticsEvent.count();
  if (eventCount === 0 && products.length >= 4) {
    await prisma.analyticsEvent.createMany({
      data: [
        { eventType: "PRODUCT_IMPRESSION", productId: products[0].id },
        { eventType: "PRODUCT_IMPRESSION", productId: products[1].id },
        { eventType: "PRODUCT_IMPRESSION", productId: products[3].id },
        { eventType: "PRODUCT_CLICK", productId: products[3].id },
        { eventType: "ADD_TO_CART", productId: products[3].id },
        { eventType: "CHECKOUT_START", productId: products[3].id },
        { eventType: "PURCHASE_COMPLETE", productId: products[3].id },
      ],
    });
  }

  // 9. SystemSetting & LoyaltyConfig defaults
  await prisma.systemSetting.upsert({
    where: { key: "default" },
    update: {},
    create: {
      key: "default",
      aiEnabled: true,
      visualSearchEnabled: true,
      personalizationEnabled: true,
      aiProvider: "GEMINI",
      aiModel: "gemini-2.5-flash",
      stylistRateLimitPerMin: 25,
      visualRateLimitPerMin: 15,
    },
  });

  await prisma.loyaltyConfig.upsert({
    where: { key: "default" },
    update: {},
    create: {
      key: "default",
      pointsPerRupeeDivisor: 20,
      rupeePerPoint: 1.0,
      pointsExpiryDays: 365,
      welcomeBonusPoints: 100,
      referralRewardPoints: 250,
      tiersJson: JSON.stringify([
        { name: "BRONZE", minLifetime: 0, multiplier: 1, perks: ["Earn 1 pt per ₹20 spent", "Member exclusive drops"] },
        { name: "SILVER", minLifetime: 500, multiplier: 1.25, perks: ["1.25× points multiplier", "Free gift wrapping", "200 birthday bonus pts"] },
        { name: "GOLD", minLifetime: 1500, multiplier: 1.5, perks: ["1.5× points multiplier", "Early access to Archive Drops", "Priority returns"] },
        { name: "OBSIDIAN", minLifetime: 3500, multiplier: 2, perks: ["2× points multiplier", "Complimentary express shipping", "Dedicated stylist support"] },
      ]),
    },
  });

  console.log("Advanced seed features completed!");
}

if (require.main === module) {
  seedAdvancedFeatures()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => defaultPrisma.$disconnect());
}
