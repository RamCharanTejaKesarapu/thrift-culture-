export const CURRENCY_SYMBOL = process.env.NEXT_PUBLIC_CURRENCY_SYMBOL || "₹";
export const CURRENCY_CODE = process.env.NEXT_PUBLIC_CURRENCY || "INR";

export function formatPrice(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: CURRENCY_CODE,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function calculateShipping(subtotalAfterDiscount: number): number {
  if (subtotalAfterDiscount <= 0) return 0;
  return subtotalAfterDiscount >= 1999 ? 0 : 99;
}

export function calculateGstTax(subtotalAfterDiscount: number): number {
  // Apparel GST in India: 5% under ₹1,000, 12% at or above ₹1,000 (computed transparently)
  if (subtotalAfterDiscount <= 0) return 0;
  const rate = subtotalAfterDiscount >= 1000 ? 0.12 : 0.05;
  return Math.round(subtotalAfterDiscount * rate);
}

export function calculateDiscountedPrice(
  basePrice: number,
  discountPercent: number
): number {
  if (!discountPercent || discountPercent <= 0) return basePrice;
  return Math.max(1, Math.round(basePrice * (1 - discountPercent / 100)));
}
