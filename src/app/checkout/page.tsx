"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  CheckCircle2,
  CreditCard,
  Gift,
  Lock,
  MapPin,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatPrice } from "@/lib/currency";

interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

interface SandboxModalState {
  orderId: string;
  orderNumber: string;
  providerOrderId: string;
  amount: number;
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

export default function CheckoutPage() {
  const { user, loadingAuth, cart, refreshStore, showToast, trackEvent } = useStore();
  const router = useRouter();

  const [fulfillmentType, setFulfillmentType] = useState<"DELIVERY" | "CLICK_AND_COLLECT">("DELIVERY");
  const [stores, setStores] = useState<
    Array<{ id: string; name: string; city: string; address: string; openingHours: string }>
  >([]);
  const [pickupStoreId, setPickupStoreId] = useState("");

  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [useNewAddress, setUseNewAddress] = useState(false);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [postalCode, setPostalCode] = useState("");

  // Gifting & Rewards state
  const [isGift, setIsGift] = useState(false);
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState("");
  const [giftCardInput, setGiftCardInput] = useState("");
  const [verifiedGiftCard, setVerifiedGiftCard] = useState<{
    code: string;
    currentBalance: number;
  } | null>(null);
  const [availableLoyaltyPts, setAvailableLoyaltyPts] = useState(0);
  const [loyaltyPtsToUse, setLoyaltyPtsToUse] = useState(0);

  const [paymentMethod, setPaymentMethod] = useState<
    "SANDBOX_UPI" | "SANDBOX_CARD" | "RAZORPAY" | "COD"
  >("SANDBOX_UPI");
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);
  const [sandboxModal, setSandboxModal] = useState<SandboxModalState | null>(null);
  const [processingSandbox, setProcessingSandbox] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    trackEvent("CHECKOUT_START", { metadata: { itemCount: cart.itemCount } });

    Promise.all([
      fetch("/api/account/addresses").then((r) => (r.ok ? r.json() : { addresses: [] })),
      fetch("/api/stores").then((r) => (r.ok ? r.json() : { stores: [] })),
      fetch("/api/loyalty").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([addrData, storeData, loyaltyData]) => {
        if (!active) return;
        const list: SavedAddress[] = addrData.addresses || [];
        setAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => a.isDefault) || list[0];
          setSelectedAddressId(def.id);
        } else {
          setUseNewAddress(true);
          setFullName(user.name || "");
          setPhone(user.phone || "");
        }
        const stList = storeData.stores || [];
        setStores(stList);
        if (stList.length > 0) setPickupStoreId(stList[0].id);

        if (loyaltyData?.account?.pointsBalance) {
          setAvailableLoyaltyPts(loyaltyData.account.pointsBalance);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user, cart.itemCount, trackEvent]);

  if (loadingAuth) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center text-xs text-neutral-500">
        Loading checkout...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Lock className="mx-auto h-10 w-10 text-neutral-400" />
        <h1 className="mt-4 text-2xl font-bold tracking-wider uppercase">
          Sign In To Checkout
        </h1>
        <p className="mt-2 text-xs text-neutral-600">
          Your shopping bag is saved. Sign in or create an account to confirm delivery & payment.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/login?next=/checkout"
            className="bg-[#0A0A0A] px-6 py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
          >
            Sign In
          </Link>
          <Link
            href="/register?next=/checkout"
            className="border border-[#0A0A0A] px-6 py-3 text-xs font-bold tracking-wider uppercase"
          >
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  if (cart.items.length === 0 && !sandboxModal) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold uppercase">Your Bag Is Empty</h1>
        <Link
          href="/shop"
          className="mt-6 inline-block bg-[#0A0A0A] px-6 py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase"
        >
          Shop Collection
        </Link>
      </div>
    );
  }

  async function launchRazorpayCheckout(data: {
    order: { id: string; orderNumber: string; totalAmount: number };
    gateway: { providerOrderId: string; amountPaise: number; keyId: string };
  }) {
    if (!window.Razorpay) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Failed to load Razorpay SDK"));
        document.body.appendChild(script);
      });
    }

    const rzp = new window.Razorpay!({
      key: data.gateway.keyId,
      amount: data.gateway.amountPaise,
      currency: "INR",
      name: "Thrift Culture",
      description: `Order ${data.order.orderNumber}`,
      order_id: data.gateway.providerOrderId,
      prefill: {
        name: user?.name,
        email: user?.email,
        contact: user?.phone || "",
      },
      theme: { color: "#0A0A0A" },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        const verifyRes = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: data.order.id,
            providerOrderId: response.razorpay_order_id,
            providerPaymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
            methodLabel: "Razorpay Checkout",
          }),
        });
        if (verifyRes.ok) {
          await refreshStore();
          router.push(`/orders/${data.order.orderNumber}?success=1`);
        } else {
          showToast("Payment verification failed", "error");
        }
      },
    });
    rzp.open();
  }

  async function handleVerifyGiftCard() {
    if (!giftCardInput.trim()) return;
    const res = await fetch(
      `/api/gift-cards?code=${encodeURIComponent(giftCardInput.trim())}`
    );
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Invalid or inactive gift card", "error");
      setVerifiedGiftCard(null);
    } else {
      setVerifiedGiftCard({
        code: data.giftCard.code,
        currentBalance: data.giftCard.currentBalance,
      });
      showToast(
        `Gift Card ${data.giftCard.code} verified (₹${data.giftCard.currentBalance})`,
        "success"
      );
    }
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    setPlacing(true);
    try {
      const payload: Record<string, unknown> = {
        paymentMethod,
        notes,
        couponCode: cart.couponCode || "",
        fulfillmentType,
        pickupStoreId: fulfillmentType === "CLICK_AND_COLLECT" ? pickupStoreId : undefined,
        isGift,
        giftWrap,
        giftMessage: giftMessage.trim() || undefined,
        giftCardCode: verifiedGiftCard?.code || undefined,
        loyaltyPointsToUse: loyaltyPtsToUse > 0 ? loyaltyPtsToUse : undefined,
      };

      if (fulfillmentType === "DELIVERY") {
        if (!useNewAddress && selectedAddressId) {
          payload.addressId = selectedAddressId;
        } else {
          payload.shippingAddress = {
            label: "Delivery",
            fullName,
            phone,
            line1,
            line2,
            city,
            state: stateName,
            postalCode,
            country: "India",
            isDefault: addresses.length === 0,
          };
        }
      }

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Checkout failed", "error");
        return;
      }

      if (!data.requiresPaymentStep) {
        await refreshStore();
        router.push(`/orders/${data.order.orderNumber}?success=1`);
        return;
      }

      if (data.paymentMode === "RAZORPAY" && data.gateway?.keyId) {
        await launchRazorpayCheckout(data);
        return;
      }

      // Open explicit Local Payment Sandbox verification modal
      setSandboxModal({
        orderId: data.order.id,
        orderNumber: data.order.orderNumber,
        providerOrderId: data.gateway.providerOrderId,
        amount: data.order.totalAmount,
      });
    } finally {
      setPlacing(false);
    }
  }

  async function handleSandboxAction(outcome: "SUCCESS" | "FAILURE") {
    if (!sandboxModal) return;
    setProcessingSandbox(true);
    try {
      const res = await fetch("/api/payments/sandbox-complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: sandboxModal.orderId,
          providerOrderId: sandboxModal.providerOrderId,
          outcome,
          methodLabel:
            paymentMethod === "SANDBOX_CARD" ? "Sandbox Card" : "Sandbox UPI",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Payment declined", "error");
        setSandboxModal(null);
        return;
      }
      await refreshStore();
      setSandboxModal(null);
      router.push(`/orders/${sandboxModal.orderNumber}?success=1`);
    } finally {
      setProcessingSandbox(false);
    }
  }

  const effectiveShipping = fulfillmentType === "CLICK_AND_COLLECT" ? 0 : cart.shippingCost;
  const giftWrapFee = giftWrap ? 99 : 0;
  const preCreditsTotal = Math.max(0, cart.subtotal - cart.discountAmount + effectiveShipping + giftWrapFee);
  const giftCardCredit = verifiedGiftCard
    ? Math.min(verifiedGiftCard.currentBalance, preCreditsTotal)
    : 0;
  const maxUsablePts = Math.min(availableLoyaltyPts, Math.max(0, preCreditsTotal - giftCardCredit));
  const appliedLoyaltyCredit = Math.min(loyaltyPtsToUse, maxUsablePts);
  const finalEstimatedPayable = Math.max(
    0,
    preCreditsTotal - giftCardCredit - appliedLoyaltyCredit
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-neutral-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-3xl font-bold tracking-[0.08em] uppercase">Checkout</h1>
        <ol className="flex items-center gap-3 text-[11px] font-bold tracking-wider uppercase text-neutral-500">
          <li className="text-[#0A0A0A]">1. Fulfillment</li>
          <li>→</li>
          <li className="text-[#0A0A0A]">2. Gifting &amp; Rewards</li>
          <li>→</li>
          <li className="text-[#0A0A0A]">3. Secure Payment</li>
        </ol>
      </div>

      <form
        onSubmit={handlePlaceOrder}
        className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12"
      >
        {/* Left: Fulfillment + Gifting + Payment */}
        <div className="lg:col-span-8 space-y-8">
          {/* Fulfillment Section */}
          <section className="border border-neutral-200 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold tracking-[0.14em] uppercase">
                1. Fulfillment Method
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setFulfillmentType("DELIVERY")}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase ${
                    fulfillmentType === "DELIVERY"
                      ? "bg-[#0A0A0A] text-[#F5F0E6]"
                      : "border border-neutral-300 text-[#0A0A0A]"
                  }`}
                >
                  <Truck className="h-3.5 w-3.5" /> Doorstep Delivery
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillmentType("CLICK_AND_COLLECT")}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase ${
                    fulfillmentType === "CLICK_AND_COLLECT"
                      ? "bg-[#0A0A0A] text-[#F5F0E6]"
                      : "border border-neutral-300 text-[#0A0A0A]"
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5" /> Click &amp; Collect
                </button>
              </div>
            </div>

            {fulfillmentType === "CLICK_AND_COLLECT" ? (
              <div className="mt-5 space-y-3">
                <p className="text-xs text-neutral-600">
                  Collect free of charge from a Thrift Culture Indian flagship studio. You&apos;ll receive a unique 6-character Pickup Code on your order confirmation.
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {stores.map((st) => (
                    <label
                      key={st.id}
                      className={`cursor-pointer border p-4 text-xs transition ${
                        pickupStoreId === st.id
                          ? "border-[#0A0A0A] bg-[#F5F0E6]/50"
                          : "border-neutral-200 hover:border-neutral-400"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold uppercase">{st.name}</span>
                        <input
                          type="radio"
                          name="pickupStore"
                          checked={pickupStoreId === st.id}
                          onChange={() => setPickupStoreId(st.id)}
                        />
                      </div>
                      <p className="mt-1 text-neutral-600">
                        {st.address}, {st.city}
                      </p>
                      <p className="mt-1 text-[11px] text-emerald-700 font-semibold">
                        Free Pickup &bull; {st.openingHours}
                      </p>
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-neutral-500">
                    Delivery Address (India)
                  </span>
                  {addresses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setUseNewAddress((v) => !v)}
                      className="text-xs font-semibold underline"
                    >
                      {useNewAddress ? "Use saved address" : "+ Add new address"}
                    </button>
                  )}
                </div>

            {!useNewAddress && addresses.length > 0 ? (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`cursor-pointer border p-4 text-xs transition ${
                      selectedAddressId === addr.id
                        ? "border-[#0A0A0A] bg-[#F5F0E6]/50"
                        : "border-neutral-200 hover:border-neutral-400"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase">{addr.label}</span>
                      <input
                        type="radio"
                        name="savedAddr"
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                      />
                    </div>
                    <p className="mt-1.5 font-semibold">{addr.fullName}</p>
                    <p className="text-neutral-600">{addr.line1}</p>
                    {addr.line2 && <p className="text-neutral-600">{addr.line2}</p>}
                    <p className="text-neutral-600">
                      {addr.city}, {addr.state} — {addr.postalCode}
                    </p>
                    <p className="mt-1 text-neutral-500">{addr.phone}</p>
                  </label>
                ))}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name *"
                  className="border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
                />
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-Digit Mobile Number *"
                  className="border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
                />
                <input
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="House / Flat No., Building, Street *"
                  className="sm:col-span-2 border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
                />
                <input
                  value={line2}
                  onChange={(e) => setLine2(e.target.value)}
                  placeholder="Locality / Landmark (optional)"
                  className="sm:col-span-2 border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
                />
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City *"
                  className="border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
                />
                <input
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="State *"
                  className="border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
                />
                <input
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="6-Digit PIN Code (e.g. 400050) *"
                  className="border border-neutral-300 px-3 py-2.5 text-xs outline-none focus:border-[#0A0A0A]"
                />
              </div>
            )}
              </div>
            )}
          </section>

          {/* Gifting, Gift Card & Loyalty Redemption */}
          <section className="border border-neutral-200 p-6 space-y-5">
            <h2 className="text-sm font-bold tracking-[0.14em] uppercase">
              2. Gifting, Gift Cards &amp; Circle Points
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-start gap-2.5 border border-neutral-200 p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={isGift}
                  onChange={(e) => setIsGift(e.target.checked)}
                  className="mt-0.5 accent-[#0A0A0A]"
                />
                <div>
                  <span className="font-bold uppercase flex items-center gap-1">
                    <Gift className="h-3.5 w-3.5" /> This Is A Gift
                  </span>
                  <span className="text-neutral-500">
                    Generates price-free Gift Receipt option on order page
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 border border-neutral-200 p-3 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={giftWrap}
                  onChange={(e) => {
                    setGiftWrap(e.target.checked);
                    if (e.target.checked) setIsGift(true);
                  }}
                  className="mt-0.5 accent-[#0A0A0A]"
                />
                <div>
                  <span className="font-bold uppercase">Signature Gift Wrap (+₹99)</span>
                  <span className="block text-neutral-500">
                    Recycled organic linen pouch &amp; embossed note card
                  </span>
                </div>
              </label>
            </div>

            {isGift && (
              <textarea
                rows={2}
                value={giftMessage}
                onChange={(e) => setGiftMessage(e.target.value)}
                placeholder="Write a personal gift message to include in the parcel..."
                className="w-full border border-neutral-300 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
              />
            )}

            <div className="grid grid-cols-1 gap-4 border-t border-neutral-200 pt-4 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold uppercase text-neutral-600">
                  Redeem Digital Gift Card
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={giftCardInput}
                    onChange={(e) => setGiftCardInput(e.target.value)}
                    placeholder="TC-GIFT-2026-1000"
                    className="flex-1 border border-neutral-300 px-3 py-2 text-xs font-mono uppercase outline-none focus:border-[#0A0A0A]"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyGiftCard}
                    className="bg-[#0A0A0A] px-3.5 py-2 text-[11px] font-bold text-[#F5F0E6] uppercase"
                  >
                    Apply
                  </button>
                </div>
                {verifiedGiftCard && (
                  <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                    Active credit: {formatPrice(verifiedGiftCard.currentBalance)} (Applying{" "}
                    {formatPrice(giftCardCredit)})
                  </p>
                )}
              </div>

              <div>
                <label className="flex items-center justify-between text-[11px] font-bold uppercase text-neutral-600">
                  <span className="inline-flex items-center gap-1">
                    <Award className="h-3.5 w-3.5" /> Redeem Circle Points
                  </span>
                  <span>Balance: {availableLoyaltyPts} pts</span>
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="number"
                    min={0}
                    max={maxUsablePts}
                    value={loyaltyPtsToUse}
                    onChange={(e) =>
                      setLoyaltyPtsToUse(
                        Math.max(0, Math.min(maxUsablePts, Number(e.target.value) || 0))
                      )
                    }
                    className="flex-1 border border-neutral-300 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
                  />
                  <button
                    type="button"
                    onClick={() => setLoyaltyPtsToUse(maxUsablePts)}
                    className="border border-[#0A0A0A] px-3 py-2 text-[11px] font-bold uppercase hover:bg-neutral-50"
                  >
                    Max
                  </button>
                </div>
                {appliedLoyaltyCredit > 0 && (
                  <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                    Redeeming {appliedLoyaltyCredit} pts (-{formatPrice(appliedLoyaltyCredit)})
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Payment Method Section */}
          <section className="border border-neutral-200 p-6">
            <h2 className="text-sm font-bold tracking-[0.14em] uppercase">
              3. Payment Method
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Card details are never stored on our servers. Verified cryptographic signature check.
            </p>

            <div className="mt-4 space-y-3">
              <label
                className={`flex cursor-pointer items-center justify-between border p-4 text-xs ${
                  paymentMethod === "SANDBOX_UPI" || paymentMethod === "RAZORPAY"
                    ? "border-[#0A0A0A] bg-[#F5F0E6]/40"
                    : "border-neutral-200"
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payMethod"
                    checked={paymentMethod === "SANDBOX_UPI" || paymentMethod === "RAZORPAY"}
                    onChange={() => setPaymentMethod("SANDBOX_UPI")}
                  />
                  <div>
                    <p className="font-bold">UPI / QR (GPay, PhonePe, Paytm)</p>
                    <p className="text-neutral-500">
                      Instant verification via Razorpay / Test Sandbox Gateway
                    </p>
                  </div>
                </div>
                <ShieldCheck className="h-4 w-4 text-emerald-700" />
              </label>

              <label
                className={`flex cursor-pointer items-center justify-between border p-4 text-xs ${
                  paymentMethod === "SANDBOX_CARD"
                    ? "border-[#0A0A0A] bg-[#F5F0E6]/40"
                    : "border-neutral-200"
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payMethod"
                    checked={paymentMethod === "SANDBOX_CARD"}
                    onChange={() => setPaymentMethod("SANDBOX_CARD")}
                  />
                  <div>
                    <p className="font-bold">Credit / Debit Card / NetBanking</p>
                    <p className="text-neutral-500">
                      Visa, Mastercard, RuPay via Razorpay / Test Sandbox Gateway
                    </p>
                  </div>
                </div>
                <CreditCard className="h-4 w-4 text-[#0A0A0A]" />
              </label>

              <label
                className={`flex cursor-pointer items-center justify-between border p-4 text-xs ${
                  paymentMethod === "COD"
                    ? "border-[#0A0A0A] bg-[#F5F0E6]/40"
                    : "border-neutral-200"
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="payMethod"
                    checked={paymentMethod === "COD"}
                    onChange={() => setPaymentMethod("COD")}
                  />
                  <div>
                    <p className="font-bold">Cash on Delivery (COD)</p>
                    <p className="text-neutral-500">
                      Pay in cash or UPI upon doorstep delivery
                    </p>
                  </div>
                </div>
                <Truck className="h-4 w-4 text-[#0A0A0A]" />
              </label>
            </div>

            <div className="mt-4">
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Delivery instructions (optional)"
                className="w-full border border-neutral-300 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
              />
            </div>
          </section>
        </div>

        {/* Right: Order Review */}
        <div className="lg:col-span-4">
          <div className="sticky top-28 border border-neutral-200 bg-[#F7F7F5] p-6">
            <h2 className="text-sm font-bold tracking-[0.14em] uppercase">
              Bag Summary ({cart.itemCount})
            </h2>

            <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
              {cart.items.map((item) => (
                <div key={item.id} className="flex gap-3 text-xs">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-16 w-12 object-cover bg-white"
                  />
                  <div className="flex-1">
                    <p className="font-semibold line-clamp-1">{item.title}</p>
                    <p className="text-neutral-500">
                      {item.colorName} · {item.sizeName} × {item.quantity}
                    </p>
                    <p className="mt-0.5 font-bold">
                      {formatPrice(item.lineTotal)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 space-y-2 border-t border-neutral-200 pt-4 text-xs">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatPrice(cart.subtotal)}</span>
              </div>
              {cart.discountAmount > 0 && (
                <div className="flex justify-between text-[#E50010] font-semibold">
                  <span>Discount ({cart.couponCode})</span>
                  <span>-{formatPrice(cart.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>
                  {fulfillmentType === "CLICK_AND_COLLECT"
                    ? "Store Pickup Shipping"
                    : "Shipping"}
                </span>
                <span>
                  {effectiveShipping === 0
                    ? "FREE"
                    : formatPrice(effectiveShipping)}
                </span>
              </div>
              {giftWrapFee > 0 && (
                <div className="flex justify-between">
                  <span>Signature Gift Wrap</span>
                  <span>{formatPrice(giftWrapFee)}</span>
                </div>
              )}
              {giftCardCredit > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Gift Card ({verifiedGiftCard?.code})</span>
                  <span>-{formatPrice(giftCardCredit)}</span>
                </div>
              )}
              {appliedLoyaltyCredit > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Circle Points ({appliedLoyaltyCredit} pts)</span>
                  <span>-{formatPrice(appliedLoyaltyCredit)}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-500">
                <span>GST (included)</span>
                <span>{formatPrice(cart.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-neutral-300 pt-3 text-base font-bold">
                <span>Total Payable</span>
                <span>{formatPrice(finalEstimatedPayable)}</span>
              </div>
              {finalEstimatedPayable === 0 && (
                <p className="text-[11px] font-semibold text-emerald-700">
                  Covered in full by credits — confirms immediately!
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={placing}
              className="mt-6 w-full bg-[#0A0A0A] py-4 text-xs font-bold tracking-[0.18em] text-[#F5F0E6] uppercase hover:bg-neutral-800 disabled:opacity-50"
            >
              {placing ? "Processing..." : "Place Order"}
            </button>
          </div>
        </div>
      </form>

      {/* Transparent Test Sandbox Payment Gateway Modal */}
      {sandboxModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md bg-white p-6 shadow-2xl border border-neutral-200">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <span className="bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 uppercase">
                  Test Sandbox Mode
                </span>
                <h3 className="mt-1 text-base font-bold uppercase">
                  Thrift Culture Payment Gateway
                </h3>
              </div>
              <Lock className="h-5 w-5 text-neutral-500" />
            </div>

            <div className="mt-4 space-y-2 bg-[#F7F7F5] p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-500">Order Number</span>
                <span className="font-mono font-bold">{sandboxModal.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Gateway Ref</span>
                <span className="font-mono">{sandboxModal.providerOrderId}</span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-2 border-t border-neutral-200">
                <span>Amount</span>
                <span>{formatPrice(sandboxModal.amount)}</span>
              </div>
            </div>

            <p className="mt-4 text-[11px] leading-relaxed text-neutral-500">
              Razorpay keys are not set in <code className="font-mono">.env</code>, so checkout is running in verified Test Sandbox Mode (HMAC-SHA256 signed). Choose an outcome to verify the full order & email pipeline:
            </p>

            <div className="mt-5 grid grid-cols-1 gap-2.5">
              <button
                type="button"
                disabled={processingSandbox}
                onClick={() => handleSandboxAction("SUCCESS")}
                className="flex items-center justify-center gap-2 bg-[#0A0A0A] py-3 text-xs font-bold tracking-wider text-[#F5F0E6] uppercase hover:bg-neutral-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                {processingSandbox ? "Verifying..." : "Authorize & Complete Payment"}
              </button>
              <button
                type="button"
                disabled={processingSandbox}
                onClick={() => handleSandboxAction("FAILURE")}
                className="border border-[#E50010] py-2.5 text-xs font-semibold tracking-wider text-[#E50010] uppercase hover:bg-red-50 disabled:opacity-50"
              >
                Simulate Payment Failure / Decline
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
