import { PrismaClient, UserRole, DiscountType, BannerPlacement } from "@prisma/client";
import bcrypt from "bcryptjs";
import { seedAdvancedFeatures } from "./seed-advanced";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Thrift Culture database...");

  const adminPassword = process.env.ADMIN_SEED_PASSWORD || "Admin@Thrift2026";
  const adminEmail = process.env.ADMIN_SEED_EMAIL || "admin@thriftculture.in";

  const adminHash = await bcrypt.hash(adminPassword, 12);
  const customerHash = await bcrypt.hash("Customer@2026", 12);

  // 1. Users & AdminProfile
  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: "Arjun Mehta (Founder & Admin)",
      role: UserRole.SUPER_ADMIN,
      emailVerified: true,
    },
    create: {
      email: adminEmail,
      name: "Arjun Mehta (Founder & Admin)",
      phone: "+91 98201 11223",
      passwordHash: adminHash,
      role: UserRole.SUPER_ADMIN,
      emailVerified: true,
    },
  });

  await prisma.adminProfile.upsert({
    where: { userId: adminUser.id },
    update: { department: "Executive & Merchandising", permissions: "ALL" },
    create: {
      userId: adminUser.id,
      department: "Executive & Merchandising",
      permissions: "ALL",
    },
  });

  const customerUser = await prisma.user.upsert({
    where: { email: "aanya@thriftculture.in" },
    update: {},
    create: {
      email: "aanya@thriftculture.in",
      name: "Aanya Sharma",
      phone: "+91 98765 43210",
      passwordHash: customerHash,
      role: UserRole.CUSTOMER,
      emailVerified: true,
    },
  });

  // 2. Sizes
  const sizeDefs = [
    { name: "XS", code: "XS", categoryType: "APPAREL", sortOrder: 1 },
    { name: "S", code: "S", categoryType: "APPAREL", sortOrder: 2 },
    { name: "M", code: "M", categoryType: "APPAREL", sortOrder: 3 },
    { name: "L", code: "L", categoryType: "APPAREL", sortOrder: 4 },
    { name: "XL", code: "XL", categoryType: "APPAREL", sortOrder: 5 },
    { name: "XXL", code: "XXL", categoryType: "APPAREL", sortOrder: 6 },
    { name: "28", code: "28", categoryType: "DENIM", sortOrder: 7 },
    { name: "30", code: "30", categoryType: "DENIM", sortOrder: 8 },
    { name: "32", code: "32", categoryType: "DENIM", sortOrder: 9 },
    { name: "34", code: "34", categoryType: "DENIM", sortOrder: 10 },
    { name: "4-6Y", code: "4-6Y", categoryType: "KIDS", sortOrder: 11 },
    { name: "7-9Y", code: "7-9Y", categoryType: "KIDS", sortOrder: 12 },
    { name: "10-12Y", code: "10-12Y", categoryType: "KIDS", sortOrder: 13 },
  ];

  const sizes: Record<string, string> = {};
  for (const s of sizeDefs) {
    const rec = await prisma.size.upsert({
      where: { code: s.code },
      update: s,
      create: s,
    });
    sizes[s.code] = rec.id;
  }

  // 3. Colors
  const colorDefs = [
    { name: "Obsidian Black", hexCode: "#0A0A0A" },
    { name: "Warm Cream", hexCode: "#F5F0E6" },
    { name: "Burgundy Wine", hexCode: "#5B1E28" },
    { name: "Charcoal Slate", hexCode: "#3A3C40" },
    { name: "Vintage Indigo", hexCode: "#7092B8" },
    { name: "Cobalt Stripe", hexCode: "#2250A6" },
    { name: "Forest Sage", hexCode: "#2E4C3D" },
    { name: "Ivory Linen", hexCode: "#EAE4D8" },
  ];

  const colors: Record<string, string> = {};
  for (const c of colorDefs) {
    const rec = await prisma.color.upsert({
      where: { name: c.name },
      update: { hexCode: c.hexCode },
      create: c,
    });
    colors[c.name] = rec.id;
  }

  // 4. Categories
  const catDefs = [
    {
      name: "Women",
      slug: "women",
      description: "Minimalist tailoring, knitwear, and reworked silhouettes for women.",
      imageUrl: "/images/hero-womens.jpg",
      sortOrder: 1,
      isFeatured: true,
    },
    {
      name: "Men",
      slug: "men",
      description: "Heavyweight streetwear, wool outerwear, relaxed denim, and crisp shirting.",
      imageUrl: "/images/hero-streetwear.jpg",
      sortOrder: 2,
      isFeatured: true,
    },
    {
      name: "Kids",
      slug: "kids",
      description: "Soft organic cotton layers built for comfort, play, and durability.",
      imageUrl: "/images/prod-kids-hoodie.jpg",
      sortOrder: 3,
      isFeatured: true,
    },
    {
      name: "New Arrivals",
      slug: "new-arrivals",
      description: "Fresh weekly archive drops and limited-batch essentials.",
      imageUrl: "/images/prod-ivory-blazer.jpg",
      sortOrder: 4,
      isFeatured: true,
    },
    {
      name: "Trending",
      slug: "trending",
      description: "Most-saved and top-rated Thrift Culture pieces right now.",
      imageUrl: "/images/prod-charcoal-jacket.jpg",
      sortOrder: 5,
      isFeatured: false,
    },
    {
      name: "Sale",
      slug: "sale",
      description: "Seasonal markdowns up to 35% off on archive silhouettes.",
      imageUrl: "/images/prod-burgundy-sweatshirt.jpg",
      sortOrder: 6,
      isFeatured: false,
    },
  ];

  const categories: Record<string, string> = {};
  for (const c of catDefs) {
    const rec = await prisma.category.upsert({
      where: { slug: c.slug },
      update: c,
      create: c,
    });
    categories[c.slug] = rec.id;
  }

  // 5. Products + Images + Variants + Inventory
  const productSeeds = [
    {
      title: "Heavyweight Boxy Fleece Sweatshirt",
      slug: "heavyweight-boxy-fleece-sweatshirt",
      skuPrefix: "TC-M-SWT",
      description:
        "Crafted from 460 GSM brushed organic cotton fleece with dropped shoulders, double-ribbed cuffs, and a relaxed boxy drape. Pre-washed for zero shrinkage and vintage hand-feel.",
      fabricCare: "100% Organic Cotton (460 GSM). Machine wash cold inside out. Do not tumble dry.",
      fitNote: "Relaxed boxy fit. Take your normal size for an oversized look.",
      basePrice: 2499,
      compareAtPrice: 2999,
      discountPercent: 17,
      categoryId: categories["men"],
      gender: "MEN",
      collectionTag: "ARCHIVE DROP",
      isFeatured: true,
      isTrending: true,
      isNewArrival: true,
      images: [
        { url: "/images/prod-burgundy-sweatshirt.jpg", altText: "Burgundy Heavyweight Boxy Fleece Sweatshirt", isPrimary: true },
        { url: "/images/prod-charcoal-jacket.jpg", altText: "Studio styling detail", isPrimary: false },
      ],
      sizeCodes: ["S", "M", "L", "XL"],
      colorNames: ["Burgundy Wine", "Obsidian Black"],
      stockPerVariant: 18,
    },
    {
      title: "Cropped Charcoal Wool Zip Jacket",
      slug: "cropped-charcoal-wool-zip-jacket",
      skuPrefix: "TC-M-JKT",
      description:
        "Architectural cropped blouson crafted in recycled wool-blend melton with a two-way brushed silver zipper, welt pockets, and satin lining for effortless cold-weather layering.",
      fabricCare: "65% Recycled Wool, 35% Polyester. Dry clean recommended.",
      fitNote: "Cropped waist, structured shoulder.",
      basePrice: 4499,
      compareAtPrice: 5499,
      discountPercent: 18,
      categoryId: categories["men"],
      gender: "MEN",
      collectionTag: "OUTERWEAR EDIT",
      isFeatured: true,
      isTrending: true,
      isNewArrival: true,
      images: [
        { url: "/images/prod-charcoal-jacket.jpg", altText: "Cropped Charcoal Wool Zip Jacket", isPrimary: true },
        { url: "/images/hero-streetwear.jpg", altText: "Campaign lookbook styling", isPrimary: false },
      ],
      sizeCodes: ["S", "M", "L", "XL"],
      colorNames: ["Charcoal Slate", "Obsidian Black"],
      stockPerVariant: 12,
    },
    {
      title: "Vintage Wash Straight Denim Jeans",
      slug: "vintage-wash-straight-denim-jeans",
      skuPrefix: "TC-U-DNM",
      description:
        "13.5 oz rigid-drape recycled cotton denim washed with eco-ozone finishing for a lived-in 90s light indigo fade. Classic 5-pocket construction with matte antique rivets.",
      fabricCare: "80% Organic Cotton, 20% Recycled Cotton. Wash cold sparingly.",
      fitNote: "Mid-rise, relaxed straight leg.",
      basePrice: 2799,
      compareAtPrice: 3299,
      discountPercent: 15,
      categoryId: categories["men"],
      gender: "UNISEX",
      collectionTag: "CORE DENIM",
      isFeatured: true,
      isTrending: true,
      isNewArrival: false,
      images: [
        { url: "/images/prod-denim-jeans.jpg", altText: "Vintage Wash Straight Denim Jeans", isPrimary: true },
      ],
      sizeCodes: ["28", "30", "32", "34"],
      colorNames: ["Vintage Indigo", "Obsidian Black"],
      stockPerVariant: 20,
    },
    {
      title: "Ivory Tailored Oversized Linen Blazer",
      slug: "ivory-tailored-oversized-linen-blazer",
      skuPrefix: "TC-W-BLZ",
      description:
        "Single-breasted tailored blazer in breathable European flax linen blend. Features notched lapels, horn-style matte buttons, and interior welt pocket for clean architectural structure.",
      fabricCare: "55% Linen, 45% Viscose. Gentle dry clean or steam refresh.",
      fitNote: "Tailored oversized silhouette.",
      basePrice: 4299,
      compareAtPrice: 4999,
      discountPercent: 14,
      categoryId: categories["women"],
      gender: "WOMEN",
      collectionTag: "GALLERY EDIT",
      isFeatured: true,
      isTrending: true,
      isNewArrival: true,
      images: [
        { url: "/images/prod-ivory-blazer.jpg", altText: "Ivory Tailored Oversized Linen Blazer", isPrimary: true },
        { url: "/images/hero-womens.jpg", altText: "Ivory Blazer editorial look", isPrimary: false },
      ],
      sizeCodes: ["XS", "S", "M", "L"],
      colorNames: ["Ivory Linen", "Obsidian Black"],
      stockPerVariant: 14,
    },
    {
      title: "Matte Black Ribbed Knit Midi Dress",
      slug: "matte-black-ribbed-knit-midi-dress",
      skuPrefix: "TC-W-DRS",
      description:
        "Sculpted sleeveless midi slip dress spun from fine-gauge organic cotton modal rib. Moves smoothly from daytime minimalism under a blazer to evening dining.",
      fabricCare: "62% Organic Cotton, 33% Modal, 5% Elastane. Hand wash cold, lay flat.",
      fitNote: "Body-skimming midi length with gentle stretch.",
      basePrice: 2299,
      compareAtPrice: 2899,
      discountPercent: 21,
      categoryId: categories["women"],
      gender: "WOMEN",
      collectionTag: "NIGHT ARCHIVE",
      isFeatured: true,
      isTrending: true,
      isNewArrival: true,
      images: [
        { url: "/images/prod-black-dress.jpg", altText: "Matte Black Ribbed Knit Midi Dress", isPrimary: true },
      ],
      sizeCodes: ["XS", "S", "M", "L"],
      colorNames: ["Obsidian Black", "Warm Cream"],
      stockPerVariant: 16,
    },
    {
      title: "Warm Cream Cable-Knit Pullover",
      slug: "warm-cream-cable-knit-pullover",
      skuPrefix: "TC-W-KNT",
      description:
        "Chunky fisherman-inspired cable-knit sweater in unbleached ivory cotton yarn. Soft breathable warmth with dropped sleeves and textured rib trim.",
      fabricCare: "100% Combed Cotton Knit. Cold gentle wash, dry flat.",
      fitNote: "Relaxed cozy fit.",
      basePrice: 2699,
      compareAtPrice: null,
      discountPercent: 0,
      categoryId: categories["women"],
      gender: "WOMEN",
      collectionTag: "WINTER ARCHIVE",
      isFeatured: true,
      isTrending: false,
      isNewArrival: true,
      images: [
        { url: "/images/prod-cream-knit.jpg", altText: "Warm Cream Cable-Knit Pullover", isPrimary: true },
      ],
      sizeCodes: ["XS", "S", "M", "L", "XL"],
      colorNames: ["Warm Cream", "Charcoal Slate"],
      stockPerVariant: 10,
    },
    {
      title: "Cobalt Striped Relaxed Oxford Shirt",
      slug: "cobalt-striped-relaxed-oxford-shirt",
      skuPrefix: "TC-M-SHT",
      description:
        "Yarn-dyed heavyweight Oxford cotton button-down featuring crisp cobalt & ivory vertical stripes, chest patch pocket, and curved hem built for tucked or open layering.",
      fabricCare: "100% Cotton Oxford. Machine wash warm, medium iron.",
      fitNote: "Relaxed modern cut.",
      basePrice: 1899,
      compareAtPrice: 2499,
      discountPercent: 24,
      categoryId: categories["men"],
      gender: "MEN",
      collectionTag: "STUDIO SHIRTING",
      isFeatured: false,
      isTrending: true,
      isNewArrival: true,
      images: [
        { url: "/images/prod-striped-shirt.jpg", altText: "Cobalt Striped Relaxed Oxford Shirt", isPrimary: true },
      ],
      sizeCodes: ["S", "M", "L", "XL", "XXL"],
      colorNames: ["Cobalt Stripe", "Ivory Linen"],
      stockPerVariant: 22,
    },
    {
      title: "Kids Organic Sage Zip-Up Hoodie",
      slug: "kids-organic-sage-zip-up-hoodie",
      skuPrefix: "TC-K-HDY",
      description:
        "Super-soft brushed organic cotton fleece hoodie with smooth YKK zip closure, double-lined hood, and deep kangaroo pockets for everyday playground comfort.",
      fabricCare: "100% GOTS Organic Cotton. Machine wash gentle.",
      fitNote: "True to age with room for layering.",
      basePrice: 1299,
      compareAtPrice: 1599,
      discountPercent: 19,
      categoryId: categories["kids"],
      gender: "KIDS",
      collectionTag: "MINI ARCHIVE",
      isFeatured: true,
      isTrending: false,
      isNewArrival: true,
      images: [
        { url: "/images/prod-kids-hoodie.jpg", altText: "Kids Organic Sage Zip-Up Hoodie", isPrimary: true },
      ],
      sizeCodes: ["4-6Y", "7-9Y", "10-12Y"],
      colorNames: ["Forest Sage", "Warm Cream"],
      stockPerVariant: 15,
    },
    {
      title: "Kids Relaxed Vintage Wash Denim",
      slug: "kids-relaxed-vintage-wash-denim",
      skuPrefix: "TC-K-DNM",
      description:
        "Durable soft-touch cotton denim for kids with hidden adjustable elastic waistband and reinforced knee stitching for active movement.",
      fabricCare: "98% Cotton, 2% Elastane. Machine wash cold.",
      fitNote: "Easy pull-on relaxed straight fit.",
      basePrice: 1199,
      compareAtPrice: 1499,
      discountPercent: 20,
      categoryId: categories["kids"],
      gender: "KIDS",
      collectionTag: "MINI ARCHIVE",
      isFeatured: false,
      isTrending: true,
      isNewArrival: false,
      images: [
        { url: "/images/prod-denim-jeans.jpg", altText: "Kids Relaxed Vintage Wash Denim", isPrimary: true },
      ],
      sizeCodes: ["4-6Y", "7-9Y", "10-12Y"],
      colorNames: ["Vintage Indigo"],
      stockPerVariant: 12,
    },
    {
      title: "Archive Wine Oversized Crewneck",
      slug: "archive-wine-oversized-crewneck",
      skuPrefix: "TC-W-CRW",
      description:
        "Elevated everyday crewneck in garment-dyed deep burgundy with tonal lock-stitch seams and structured collar rib. Designed for high-rotation daily wear.",
      fabricCare: "100% Ring-Spun Cotton. Wash cold with similar colors.",
      fitNote: "Oversized unisex fit.",
      basePrice: 1799,
      compareAtPrice: 2599,
      discountPercent: 31,
      categoryId: categories["sale"],
      gender: "UNISEX",
      collectionTag: "ARCHIVE SALE",
      isFeatured: false,
      isTrending: true,
      isNewArrival: false,
      images: [
        { url: "/images/prod-burgundy-sweatshirt.jpg", altText: "Archive Wine Oversized Crewneck", isPrimary: true },
      ],
      sizeCodes: ["XS", "S", "M", "L"],
      colorNames: ["Burgundy Wine", "Warm Cream"],
      stockPerVariant: 4, // Deliberately low stock so admin low-stock alerts trigger!
    },
    {
      title: "Monochrome Wool-Blend Work Overshirt",
      slug: "monochrome-wool-blend-work-overshirt",
      skuPrefix: "TC-U-OVR",
      description:
        "Mid-weight transitional overshirt combining crisp collar tailoring with utilitarian zip closure. Pairs seamlessly over knitwear or tees.",
      fabricCare: "60% Recycled Wool, 40% Poly-viscose. Dry clean.",
      fitNote: "Boxy layering fit.",
      basePrice: 3499,
      compareAtPrice: 4499,
      discountPercent: 22,
      categoryId: categories["new-arrivals"],
      gender: "UNISEX",
      collectionTag: "NEW DROP",
      isFeatured: true,
      isTrending: true,
      isNewArrival: true,
      images: [
        { url: "/images/prod-charcoal-jacket.jpg", altText: "Monochrome Wool-Blend Work Overshirt", isPrimary: true },
      ],
      sizeCodes: ["S", "M", "L", "XL"],
      colorNames: ["Charcoal Slate"],
      stockPerVariant: 9,
    },
    {
      title: "Ivory Relaxed Linen Co-ord Blazer",
      slug: "ivory-relaxed-linen-coord-blazer",
      skuPrefix: "TC-W-LNB",
      description:
        "Light-as-air unlined summer blazer in soft ivory herringbone linen. Cut with slightly elongated sleeves and subtle welt pockets.",
      fabricCare: "100% European Linen. Gentle wash or steam.",
      fitNote: "Relaxed longline silhouette.",
      basePrice: 3199,
      compareAtPrice: 4299,
      discountPercent: 26,
      categoryId: categories["sale"],
      gender: "WOMEN",
      collectionTag: "SEASONAL SALE",
      isFeatured: false,
      isTrending: false,
      isNewArrival: false,
      images: [
        { url: "/images/prod-ivory-blazer.jpg", altText: "Ivory Relaxed Linen Co-ord Blazer", isPrimary: true },
      ],
      sizeCodes: ["XS", "S", "M", "L"],
      colorNames: ["Ivory Linen"],
      stockPerVariant: 7,
    },
  ];

  const createdProducts: Record<string, { id: string; variantId: string; title: string; basePrice: number }> = {};

  for (const p of productSeeds) {
    const existing = await prisma.product.findUnique({
      where: { slug: p.slug },
      include: { variants: true },
    });

    if (existing) {
      createdProducts[p.slug] = {
        id: existing.id,
        variantId: existing.variants[0]?.id || "",
        title: existing.title,
        basePrice: existing.basePrice,
      };
      continue;
    }

    const created = await prisma.product.create({
      data: {
        title: p.title,
        slug: p.slug,
        skuPrefix: p.skuPrefix,
        description: p.description,
        fabricCare: p.fabricCare,
        fitNote: p.fitNote,
        basePrice: p.basePrice,
        compareAtPrice: p.compareAtPrice,
        discountPercent: p.discountPercent,
        categoryId: p.categoryId,
        gender: p.gender,
        collectionTag: p.collectionTag,
        isFeatured: p.isFeatured,
        isTrending: p.isTrending,
        isNewArrival: p.isNewArrival,
        isActive: true,
        ratingAvg: 4.8,
        reviewCount: 1,
        images: {
          create: p.images.map((img, idx) => ({
            url: img.url,
            altText: img.altText,
            sortOrder: idx,
            isPrimary: img.isPrimary,
          })),
        },
      },
    });

    let firstVariantId = "";
    for (const colorName of p.colorNames) {
      const colorId = colors[colorName];
      for (const sizeCode of p.sizeCodes) {
        const sizeId = sizes[sizeCode];
        const sku = `${p.skuPrefix}-${colorName.slice(0, 3).toUpperCase()}-${sizeCode}`;
        const variant = await prisma.productVariant.create({
          data: {
            productId: created.id,
            sizeId,
            colorId,
            sku,
            isActive: true,
            inventory: {
              create: {
                quantity: p.stockPerVariant,
                reserved: 0,
                lowStockThreshold: 5,
              },
            },
          },
        });
        if (!firstVariantId) firstVariantId = variant.id;
      }
    }

    // Seed verified review
    await prisma.review.create({
      data: {
        productId: created.id,
        userId: customerUser.id,
        rating: 5,
        title: "Incredible fabric weight & silhouette",
        comment: `The ${p.title} feels like luxury archive quality. Stitching and drape are spot on.`,
        isVerifiedPurchase: true,
        isApproved: true,
      },
    });

    createdProducts[p.slug] = {
      id: created.id,
      variantId: firstVariantId,
      title: created.title,
      basePrice: created.basePrice,
    };
  }

  // 6. Customer Address
  const existingAddr = await prisma.address.findFirst({
    where: { userId: customerUser.id },
  });
  if (!existingAddr) {
    await prisma.address.create({
      data: {
        userId: customerUser.id,
        label: "Home",
        fullName: "Aanya Sharma",
        phone: "+91 98765 43210",
        line1: "402 Sea Breeze Apartments, Chapel Road",
        line2: "Bandra West",
        city: "Mumbai",
        state: "Maharashtra",
        postalCode: "400050",
        country: "India",
        isDefault: true,
      },
    });
  }

  // 7. Coupons
  const couponSeeds = [
    {
      code: "THRIFT10",
      description: "10% off on orders above ₹1,499 (max ₹750)",
      discountType: DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 1499,
      maxDiscount: 750,
      usageLimit: 500,
    },
    {
      code: "ARCHIVE20",
      description: "Flat 20% off archive drop above ₹2,499 (max ₹1,200)",
      discountType: DiscountType.PERCENTAGE,
      discountValue: 20,
      minOrderAmount: 2499,
      maxDiscount: 1200,
      usageLimit: 250,
    },
    {
      code: "FIRST500",
      description: "₹500 off orders above ₹2,999",
      discountType: DiscountType.FIXED,
      discountValue: 500,
      minOrderAmount: 2999,
      maxDiscount: 500,
      usageLimit: 200,
    },
  ];

  for (const cp of couponSeeds) {
    await prisma.coupon.upsert({
      where: { code: cp.code },
      update: cp,
      create: cp,
    });
  }

  // 8. Sample Order for Order History & Admin Analytics
  const sampleOrder = await prisma.order.findUnique({
    where: { orderNumber: "TC-2026-1001" },
  });
  if (!sampleOrder && createdProducts["ivory-tailored-oversized-linen-blazer"]) {
    const prod = createdProducts["ivory-tailored-oversized-linen-blazer"];
    await prisma.order.create({
      data: {
        orderNumber: "TC-2026-1001",
        userId: customerUser.id,
        email: customerUser.email,
        shippingFullName: "Aanya Sharma",
        shippingPhone: "+91 98765 43210",
        shippingLine1: "402 Sea Breeze Apartments, Chapel Road",
        shippingLine2: "Bandra West",
        shippingCity: "Mumbai",
        shippingState: "Maharashtra",
        shippingPostalCode: "400050",
        shippingCountry: "India",
        subtotal: prod.basePrice,
        discountAmount: 0,
        shippingCost: 0,
        taxAmount: Math.round(prod.basePrice * 0.12),
        totalAmount: prod.basePrice,
        currency: "INR",
        status: "DELIVERED",
        paymentStatus: "PAID",
        paymentMethod: "SANDBOX_UPI",
        trackingNumber: "BD994827162IN",
        courierName: "BlueDart Express",
        estimatedDelivery: new Date(),
        items: {
          create: {
            productId: prod.id,
            variantId: prod.variantId,
            title: prod.title,
            sizeName: "M",
            colorName: "Ivory Linen",
            sku: "TC-W-BLZ-IVO-M",
            unitPrice: prod.basePrice,
            quantity: 1,
            totalPrice: prod.basePrice,
            imageUrl: "/images/prod-ivory-blazer.jpg",
          },
        },
        payments: {
          create: {
            provider: "SANDBOX",
            providerOrderId: "order_tc_seed_1001",
            providerPaymentId: "pay_tc_seed_1001",
            amount: prod.basePrice,
            currency: "INR",
            status: "PAID",
            method: "UPI",
          },
        },
      },
    });
  }

  // 9. Site Banners (Admin-editable!)
  const bannerCount = await prisma.siteBanner.count();
  if (bannerCount === 0) {
    await prisma.siteBanner.createMany({
      data: [
        {
          title: "FLAT 20% OFF ARCHIVE ESSENTIALS | USE CODE ARCHIVE20",
          subtitle: "Free pan-India shipping above ₹1,999 · 14-day hassle-free returns",
          badgeText: "LIMITED DROP",
          ctaText: "SHOP SALE",
          ctaLink: "/collections/sale",
          placement: BannerPlacement.ANNOUNCEMENT,
          theme: "CRIMSON",
          sortOrder: 0,
          isActive: true,
        },
        {
          title: "ARCHIVE AUTUMN DROP",
          subtitle: "Reworked outerwear, 460 GSM fleece, and minimalist silhouettes designed in India.",
          badgeText: "NEW SEASON",
          ctaText: "SHOP NEW ARRIVALS",
          ctaLink: "/collections/new-arrivals",
          imageUrl: "/images/hero-streetwear.jpg",
          placement: BannerPlacement.HERO,
          theme: "DARK",
          sortOrder: 1,
          isActive: true,
        },
        {
          title: "TAILORED IVORY & LINEN",
          subtitle: "Architectural women's essentials in breathable European flax and organic rib.",
          badgeText: "WOMEN'S EDIT",
          ctaText: "EXPLORE WOMEN",
          ctaLink: "/collections/women",
          imageUrl: "/images/hero-womens.jpg",
          placement: BannerPlacement.HERO,
          theme: "LIGHT",
          sortOrder: 2,
          isActive: true,
        },
        {
          title: "FLAT 20% OFF TEES, KNITS & DENIM",
          subtitle: "Members get extra 10% off first purchase with code THRIFT10.",
          badgeText: "ONLINE EXCLUSIVE",
          ctaText: "SHOP THE EDIT",
          ctaLink: "/collections/sale",
          placement: BannerPlacement.PROMO_STRIP,
          theme: "CRIMSON",
          sortOrder: 3,
          isActive: true,
        },
        {
          title: "BUY • WEAR • REPEAT",
          subtitle: "Circular wardrobe pieces engineered for longevity. Small-batch production, zero deadstock waste, and responsible fabrics.",
          badgeText: "OUR PHILOSOPHY",
          ctaText: "READ OUR STORY",
          ctaLink: "/about",
          imageUrl: "/images/prod-ivory-blazer.jpg",
          placement: BannerPlacement.EDITORIAL,
          theme: "DARK",
          sortOrder: 4,
          isActive: true,
        },
      ],
    });
  }

  // 10. Homepage Sections
  const sections = [
    {
      key: "new_arrivals",
      title: "NEW IN",
      subtitle: "Freshly landed archival silhouettes & heavyweight essentials",
      description: "Weekly small-batch releases across Men, Women, and Kids.",
      sortOrder: 1,
    },
    {
      key: "trending_now",
      title: "TRENDING NOW",
      subtitle: "Most wishlisted and top-reviewed silhouettes this week",
      description: "Curated circular staples from our Mumbai & Delhi studios.",
      sortOrder: 2,
    },
    {
      key: "brand_pledge",
      title: "BUY • WEAR • REPEAT",
      subtitle: "Circular fashion without compromise",
      description: "Every garment is crafted from heavy organic or recycled fibers built for years of rotation.",
      sortOrder: 3,
    },
  ];

  for (const sec of sections) {
    await prisma.homepageSection.upsert({
      where: { key: sec.key },
      update: sec,
      create: sec,
    });
  }

  console.log("Seed completed successfully!");
  await seedAdvancedFeatures(prisma);
  console.log(`Admin login: ${adminEmail} / ${adminPassword}`);
  console.log("Customer login: aanya@thriftculture.in / Customer@2026");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
