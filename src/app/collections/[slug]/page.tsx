import React from "react";
import { prisma } from "@/lib/prisma";
import { CatalogExplorer } from "@/components/CatalogExplorer";

export const dynamic = "force-dynamic";

const FALLBACK_META: Record<string, { title: string; subtitle: string }> = {
  women: {
    title: "Women's Collection",
    subtitle: "Minimalist tailoring, organic rib dresses, and elevated everyday knitwear.",
  },
  men: {
    title: "Men's Collection",
    subtitle: "Heavyweight cotton fleece, wool-blend outerwear, relaxed denim, and crisp Oxford shirting.",
  },
  kids: {
    title: "Kids' Collection",
    subtitle: "Soft GOTS-organic layers and durable denim built for movement.",
  },
  "new-arrivals": {
    title: "New Arrivals",
    subtitle: "Freshly dropped archival silhouettes and limited-batch essentials.",
  },
  trending: {
    title: "Trending Now",
    subtitle: "Community favorites and top-rated Thrift Culture pieces.",
  },
  sale: {
    title: "Archive Sale",
    subtitle: "Limited-time markdowns up to 35% off. Extra 10% for members with THRIFT10.",
  },
};

export default async function CollectionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cat = await prisma.category.findUnique({ where: { slug } });
  const meta = FALLBACK_META[slug];

  return (
    <CatalogExplorer
      title={cat?.name || meta?.title || slug.replace(/-/g, " ").toUpperCase()}
      subtitle={cat?.description || meta?.subtitle}
      initialCategory={slug}
    />
  );
}
