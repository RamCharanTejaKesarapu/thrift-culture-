import { prisma } from "./prisma";

export function isExternalStoreErpConfigured(): boolean {
  return Boolean(process.env.STORE_ERP_WEBHOOK_URL);
}

export async function getStoresWithAvailability(params?: {
  city?: string;
  productId?: string;
  variantId?: string;
}) {
  const stores = await prisma.store.findMany({
    where: {
      isActive: true,
      ...(params?.city ? { city: params.city } : {}),
    },
    orderBy: { name: "asc" },
    include: {
      inventory: {
        where: params?.variantId
          ? { variantId: params.variantId }
          : params?.productId
            ? { variant: { productId: params.productId } }
            : undefined,
        include: {
          variant: {
            include: {
              size: true,
              color: true,
              product: { select: { id: true, title: true, slug: true } },
            },
          },
        },
      },
    },
  });

  return {
    provider: isExternalStoreErpConfigured() ? "EXTERNAL_ERP" : "INTERNAL_POS_LEDGER",
    stores,
  };
}

export async function lookupProductByBarcodeOrSku(code: string) {
  const clean = code.trim().toUpperCase();
  if (!clean) return null;

  const byBarcode = await prisma.product.findFirst({
    where: { isActive: true, barcode: clean },
    include: {
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      variants: {
        where: { isActive: true },
        include: {
          size: true,
          color: true,
          inventory: true,
          storeInventory: { include: { store: true } },
        },
      },
    },
  });
  if (byBarcode) return byBarcode;

  const byVariant = await prisma.productVariant.findFirst({
    where: { sku: clean, isActive: true },
    include: {
      product: {
        include: {
          category: true,
          images: { orderBy: { sortOrder: "asc" } },
          variants: {
            where: { isActive: true },
            include: {
              size: true,
              color: true,
              inventory: true,
              storeInventory: { include: { store: true } },
            },
          },
        },
      },
    },
  });

  return byVariant?.product ?? null;
}
