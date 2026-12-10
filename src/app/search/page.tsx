import React from "react";
import { CatalogExplorer } from "@/components/CatalogExplorer";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  return (
    <CatalogExplorer
      title={q ? `Search: "${q}"` : "Search Catalog"}
      subtitle="Browse matching silhouettes across Women, Men, and Kids."
      initialQuery={q}
    />
  );
}
