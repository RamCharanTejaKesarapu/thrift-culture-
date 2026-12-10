"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "CUSTOMER" | "ADMIN" | "SUPER_ADMIN";
  emailVerified: boolean;
}

export interface CartItemView {
  id: string;
  variantId: string;
  productId: string;
  slug: string;
  title: string;
  sku: string;
  sizeName: string;
  colorName: string;
  colorHex: string;
  unitPrice: number;
  compareAtPrice: number | null;
  quantity: number;
  lineTotal: number;
  stockAvailable: number;
  imageUrl: string;
}

export interface CartState {
  id: string | null;
  items: CartItemView[];
  itemCount: number;
  subtotal: number;
  discountAmount: number;
  shippingCost: number;
  taxAmount: number;
  totalAmount: number;
  couponCode: string | null;
  couponMessage: string | null;
}

interface ToastMessage {
  id: number;
  text: string;
  tone: "success" | "error" | "info";
}

interface StoreContextValue {
  user: AuthUser | null;
  loadingAuth: boolean;
  cart: CartState;
  wishlistIds: string[];
  compareIds: string[];
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  isStylistOpen: boolean;
  setIsStylistOpen: (open: boolean) => void;
  analyticsConsent: boolean | null;
  setAnalyticsConsent: (allowed: boolean) => void;
  trackEvent: (
    eventType: string,
    data?: { productId?: string; orderId?: string; query?: string; metadata?: Record<string, unknown> }
  ) => void;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: "success" | "error" | "info") => void;
  refreshStore: () => Promise<void>;
  addToCart: (variantId: string, quantity?: number) => Promise<boolean>;
  updateCartQty: (itemId: string, quantity: number) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  applyCoupon: (code: string) => Promise<{ ok: boolean; message: string }>;
  removeCoupon: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<boolean>;
  logout: () => Promise<void>;
}

const EMPTY_CART: CartState = {
  id: null,
  items: [],
  itemCount: 0,
  subtotal: 0,
  discountAmount: 0,
  shippingCost: 0,
  taxAmount: 0,
  totalAmount: 0,
  couponCode: null,
  couponMessage: null,
};

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isStylistOpen, setIsStylistOpen] = useState(false);
  const [analyticsConsent, setAnalyticsConsentState] = useState<boolean | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback(
    (text: string, tone: "success" | "error" | "info" = "success") => {
      const id = Date.now();
      setToast({ id, text, tone });
      setTimeout(() => {
        setToast((curr) => (curr?.id === id ? null : curr));
      }, 3600);
    },
    []
  );

  const setAnalyticsConsent = useCallback((allowed: boolean) => {
    setAnalyticsConsentState(allowed);
    try {
      window.localStorage.setItem("tc_analytics_consent", allowed ? "1" : "0");
    } catch {}
  }, []);

  const trackEvent = useCallback(
    (
      eventType: string,
      data?: {
        productId?: string;
        orderId?: string;
        query?: string;
        metadata?: Record<string, unknown>;
      }
    ) => {
      if (analyticsConsent === false) return;
      fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventType,
          consent: true,
          ...data,
        }),
      }).catch(() => {});
    },
    [analyticsConsent]
  );

  const toggleCompare = useCallback(
    (productId: string) => {
      setCompareIds((prev) => {
        let next: string[];
        if (prev.includes(productId)) {
          next = prev.filter((id) => id !== productId);
          showToast("Removed from comparison", "info");
        } else if (prev.length >= 4) {
          showToast("Compare up to 4 products at a time", "error");
          return prev;
        } else {
          next = [...prev, productId];
          showToast("Added to product comparison", "success");
        }
        try {
          window.localStorage.setItem("tc_compare_ids", JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [showToast]
  );

  const clearCompare = useCallback(() => {
    setCompareIds([]);
    try {
      window.localStorage.removeItem("tc_compare_ids");
    } catch {}
  }, []);

  const refreshStore = useCallback(async () => {
    try {
      const [meRes, cartRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/cart", { cache: "no-store" }),
      ]);
      if (meRes.ok) {
        const meData = await meRes.json();
        setUser(meData.user || null);
        setWishlistIds(meData.wishlistProductIds || []);
      }
      if (cartRes.ok) {
        const cartData = await cartRes.json();
        setCart(cartData.cart || EMPTY_CART);
      }
    } catch {
      // Ignore transient refresh failure
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const savedCompare = window.localStorage.getItem("tc_compare_ids");
        if (savedCompare) setCompareIds(JSON.parse(savedCompare));
        const savedConsent = window.localStorage.getItem("tc_analytics_consent");
        if (savedConsent === "1") setAnalyticsConsentState(true);
        else if (savedConsent === "0") setAnalyticsConsentState(false);
      } catch {}
    });

    (async () => {
      try {
        const [meRes, cartRes] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/cart", { cache: "no-store" }),
        ]);
        if (!active) return;
        if (meRes.ok) {
          const meData = await meRes.json();
          setUser(meData.user || null);
          setWishlistIds(meData.wishlistProductIds || []);
        }
        if (cartRes.ok) {
          const cartData = await cartRes.json();
          setCart(cartData.cart || EMPTY_CART);
        }
      } finally {
        if (active) setLoadingAuth(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const addToCart = useCallback(
    async (variantId: string, quantity = 1) => {
      try {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variantId, quantity }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Could not add item to bag", "error");
          return false;
        }
        setCart(data.cart);
        setIsCartOpen(true);
        showToast("Added to your shopping bag", "success");
        trackEvent("ADD_TO_CART", { metadata: { variantId, quantity } });
        return true;
      } catch {
        showToast("Network error adding item", "error");
        return false;
      }
    },
    [showToast, trackEvent]
  );

  const updateCartQty = useCallback(
    async (itemId: string, quantity: number) => {
      const res = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, quantity }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not update quantity", "error");
        return;
      }
      setCart(data.cart);
    },
    [showToast]
  );

  const removeFromCart = useCallback(
    async (itemId: string) => {
      const res = await fetch(`/api/cart?itemId=${encodeURIComponent(itemId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok) {
        setCart(data.cart);
        showToast("Item removed from bag", "info");
      }
    },
    [showToast]
  );

  const applyCoupon = useCallback(async (code: string) => {
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { ok: false, message: data.error || "Invalid coupon code" };
    }
    setCart(data.cart);
    return { ok: true, message: data.message };
  }, []);

  const removeCoupon = useCallback(async () => {
    const res = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ couponCode: "" }),
    });
    const data = await res.json();
    if (res.ok) setCart(data.cart);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!user) {
        showToast("Please sign in to save items to your wishlist", "info");
        return false;
      }
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Wishlist update failed", "error");
        return false;
      }
      setWishlistIds((prev) =>
        data.wishlisted
          ? [...new Set([...prev, productId])]
          : prev.filter((id) => id !== productId)
      );
      showToast(
        data.wishlisted ? "Saved to wishlist" : "Removed from wishlist",
        "info"
      );
      return data.wishlisted;
    },
    [user, showToast]
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setWishlistIds([]);
    await refreshStore();
    showToast("Signed out", "info");
  }, [refreshStore, showToast]);

  return (
    <StoreContext.Provider
      value={{
        user,
        loadingAuth,
        cart,
        wishlistIds,
        compareIds,
        toggleCompare,
        clearCompare,
        isCartOpen,
        setIsCartOpen,
        isSearchOpen,
        setIsSearchOpen,
        isStylistOpen,
        setIsStylistOpen,
        analyticsConsent,
        setAnalyticsConsent,
        trackEvent,
        toast,
        showToast,
        refreshStore,
        addToCart,
        updateCartQty,
        removeFromCart,
        applyCoupon,
        removeCoupon,
        toggleWishlist,
        logout,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
