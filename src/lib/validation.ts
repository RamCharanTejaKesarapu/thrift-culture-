import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{8,16}$/, "Enter a valid phone number")
    .optional()
    .or(z.literal("")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Invalid reset token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Z]/, "Password must include an uppercase letter")
    .regex(/[0-9]/, "Password must include a number"),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{8,16}$/, "Enter a valid phone number")
    .optional()
    .or(z.literal("")),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(30).default("Home"),
  fullName: z.string().trim().min(2, "Full name is required").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{8,16}$/, "Valid 10-digit phone number required"),
  line1: z.string().trim().min(4, "Address line 1 is required").max(160),
  line2: z.string().trim().max(160).optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required").max(80),
  state: z.string().trim().min(2, "State is required").max(80),
  postalCode: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit Indian PIN code"),
  country: z.string().trim().default("India"),
  isDefault: z.boolean().optional().default(false),
});

export const cartAddSchema = z.object({
  variantId: z.string().min(1, "Variant ID is required"),
  quantity: z.number().int().min(1).max(20).default(1),
});

export const cartUpdateSchema = z.object({
  itemId: z.string().min(1),
  quantity: z.number().int().min(0).max(20),
});

export const checkoutCreateSchema = z.object({
  addressId: z.string().optional(),
  shippingAddress: addressSchema.optional(),
  paymentMethod: z.enum(["RAZORPAY", "SANDBOX_CARD", "SANDBOX_UPI", "COD"]),
  couponCode: z.string().trim().max(30).optional().or(z.literal("")),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
  fulfillmentType: z.enum(["DELIVERY", "CLICK_AND_COLLECT"]).default("DELIVERY"),
  pickupStoreId: z.string().optional().or(z.literal("")),
  isGift: z.boolean().optional().default(false),
  giftWrap: z.boolean().optional().default(false),
  giftMessage: z.string().trim().max(300).optional().or(z.literal("")),
  giftCardCode: z.string().trim().max(40).optional().or(z.literal("")),
  loyaltyPointsToUse: z.number().int().min(0).max(50000).optional().default(0),
});

export const reviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(100).optional().or(z.literal("")),
  comment: z.string().trim().min(5, "Review must be at least 5 characters").max(1000),
  fitFeedback: z
    .enum(["RUNS_SMALL", "TRUE_TO_SIZE", "RUNS_LARGE"])
    .optional(),
});

export const fitProfileSchema = z.object({
  heightCm: z.number().min(80).max(230),
  weightKg: z.number().min(15).max(200),
  chestInches: z.number().min(20).max(65).optional(),
  waistInches: z.number().min(18).max(60).optional(),
  fitPreference: z.enum(["SLIM", "REGULAR", "RELAXED"]).default("REGULAR"),
  consentGiven: z.literal(true, {
    message: "Explicit consent is required to save body measurement preferences",
  }),
});

export const giftCardPurchaseSchema = z.object({
  amount: z.number().int().min(500).max(25000),
  recipientEmail: z.string().trim().email().toLowerCase(),
  recipientName: z.string().trim().min(2).max(80),
  senderName: z.string().trim().min(2).max(80),
  message: z.string().trim().max(300).optional().or(z.literal("")),
});

export const alertSubscribeSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional().or(z.literal("")),
  email: z.string().trim().email().toLowerCase().optional(),
  alertType: z.enum(["BACK_IN_STOCK", "SIZE_AVAILABLE", "PRICE_DROP", "COLLECTION_DROP"]),
  targetPrice: z.number().int().min(99).optional(),
  channel: z.enum(["EMAIL", "IN_APP", "BOTH"]).default("BOTH"),
});

export const ticketCreateSchema = z.object({
  category: z
    .enum(["ORDER_ISSUE", "SIZE_HELP", "STORE_ASSISTANCE", "PAYMENT", "GENERAL"])
    .default("GENERAL"),
  subject: z.string().trim().min(3).max(140),
  message: z.string().trim().min(5).max(2000),
  orderNumber: z.string().trim().max(40).optional().or(z.literal("")),
  storeId: z.string().optional().or(z.literal("")),
  email: z.string().trim().email().toLowerCase().optional(),
});

export const savedListSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(200).optional().or(z.literal("")),
});

export const returnRequestSchema = z.object({
  orderId: z.string().min(1),
  type: z.enum(["RETURN", "CANCELLATION", "EXCHANGE"]),
  reason: z.string().trim().min(3, "Reason is required").max(150),
  details: z.string().trim().max(600).optional().or(z.literal("")),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  subject: z.string().trim().min(3).max(120),
  orderNumber: z.string().trim().max(40).optional().or(z.literal("")),
  message: z.string().trim().min(10, "Please enter at least 10 characters").max(2000),
});

export const productAdminSchema = z.object({
  title: z.string().trim().min(2).max(140),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(160)
    .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens"),
  skuPrefix: z.string().trim().min(2).max(20).toUpperCase(),
  description: z.string().trim().min(10).max(3000),
  fabricCare: z.string().trim().max(500).optional().or(z.literal("")),
  fitNote: z.string().trim().max(300).optional().or(z.literal("")),
  basePrice: z.number().int().min(99).max(500000),
  compareAtPrice: z.number().int().min(99).max(500000).nullable().optional(),
  discountPercent: z.number().int().min(0).max(90).default(0),
  categoryId: z.string().min(1),
  gender: z.enum(["WOMEN", "MEN", "KIDS", "UNISEX"]),
  collectionTag: z.string().trim().max(60).optional().or(z.literal("")),
  isFeatured: z.boolean().default(false),
  isTrending: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isActive: z.boolean().default(true),
  images: z
    .array(
      z.object({
        url: z.string().min(1),
        altText: z.string().optional(),
        isPrimary: z.boolean().optional(),
      })
    )
    .min(1, "At least one product image is required"),
  variants: z
    .array(
      z.object({
        sizeId: z.string().min(1),
        colorId: z.string().min(1),
        quantity: z.number().int().min(0).max(10000),
        priceOverride: z.number().int().min(99).nullable().optional(),
      })
    )
    .min(1, "At least one variant is required"),
});

export const couponAdminSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .toUpperCase()
    .regex(/^[A-Z0-9_-]+$/, "Code may contain A-Z, 0-9, _ and -"),
  description: z.string().trim().max(200).optional().or(z.literal("")),
  discountType: z.enum(["PERCENTAGE", "FIXED"]),
  discountValue: z.number().int().min(1).max(100000),
  minOrderAmount: z.number().int().min(0).default(0),
  maxDiscount: z.number().int().min(1).nullable().optional(),
  usageLimit: z.number().int().min(1).nullable().optional(),
  expiresAt: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const bannerAdminSchema = z.object({
  title: z.string().trim().min(2).max(140),
  subtitle: z.string().trim().max(300).optional().or(z.literal("")),
  badgeText: z.string().trim().max(60).optional().or(z.literal("")),
  ctaText: z.string().trim().max(50).optional().or(z.literal("")),
  ctaLink: z.string().trim().max(200).optional().or(z.literal("")),
  imageUrl: z.string().trim().max(400).optional().or(z.literal("")),
  placement: z.enum(["ANNOUNCEMENT", "HERO", "PROMO_STRIP", "EDITORIAL"]),
  theme: z.enum(["DARK", "LIGHT", "CRIMSON"]).default("DARK"),
  sortOrder: z.number().int().min(0).max(100).default(0),
  isActive: z.boolean().default(true),
});

export function sanitizeHtmlText(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
