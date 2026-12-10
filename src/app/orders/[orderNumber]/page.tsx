"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Gift,
  LifeBuoy,
  MapPin,
  Package,
  Printer,
  RefreshCw,
  Truck,
  XCircle,
} from "lucide-react";
import { formatPrice } from "@/lib/currency";
import { useStore } from "@/context/StoreContext";

interface OrderDetail {
  id: string;
  orderNumber: string;
  email: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  shippingFullName: string;
  shippingPhone: string;
  shippingLine1: string;
  shippingLine2: string | null;
  shippingCity: string;
  shippingState: string;
  shippingPostalCode: string;
  subtotal: number;
  discountAmount: number;
  shippingCost: number;
  taxAmount: number;
  totalAmount: number;
  fulfillmentType?: string;
  pickupCode?: string | null;
  pickupStatus?: string | null;
  pickupStore?: {
    name: string;
    slug: string;
    city: string;
    address: string;
    openingHours: string;
  } | null;
  isGift?: boolean;
  giftWrap?: boolean;
  giftWrapCost?: number;
  giftMessage?: string | null;
  giftCardAmount?: number;
  loyaltyPointsUsed?: number;
  loyaltyDiscount?: number;
  loyaltyPointsEarned?: number;
  trackingNumber: string | null;
  courierName: string | null;
  estimatedDelivery: string | null;
  createdAt: string;
  items: {
    id: string;
    title: string;
    sizeName: string;
    colorName: string;
    sku: string;
    unitPrice: number;
    quantity: number;
    totalPrice: number;
    imageUrl: string | null;
  }[];
  payments: {
    id: string;
    provider: string;
    providerPaymentId: string | null;
    status: string;
    method: string | null;
  }[];
  returns: {
    id: string;
    type: string;
    reason: string;
    status: string;
    refundAmount: number;
    createdAt: string;
  }[];
}

const STEPS = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];

function OrderTrackingInner() {
  const params = useParams<{ orderNumber: string }>();
  const searchParams = useSearchParams();
  const isSuccess = searchParams.get("success") === "1";
  const emailParam = searchParams.get("email") || "";
  const { showToast } = useStore();
  const [giftReceiptMode, setGiftReceiptMode] = useState(searchParams.get("gift") === "1");

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [returnOpen, setReturnOpen] = useState(false);
  const [reqType, setReqType] = useState<"RETURN" | "CANCELLATION" | "EXCHANGE">("RETURN");
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [submittingReq, setSubmittingReq] = useState(false);

  const loadOrder = useCallback(async () => {
    const qs = emailParam ? `?email=${encodeURIComponent(emailParam)}` : "";
    const res = await fetch(`/api/orders/${params.orderNumber}${qs}`, {
      cache: "no-store",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Order not found");
    } else {
      setOrder(data.order);
      setError("");
    }
    setLoading(false);
  }, [params.orderNumber, emailParam]);

  useEffect(() => {
    let active = true;
    const qs = emailParam ? `?email=${encodeURIComponent(emailParam)}` : "";
    fetch(`/api/orders/${params.orderNumber}${qs}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Order not found");
        } else {
          setOrder(data.order);
          setError("");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.orderNumber, emailParam]);

  async function handleReturnSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    setSubmittingReq(true);
    try {
      const res = await fetch("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          type: reqType,
          reason,
          details,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not submit request", "error");
      } else {
        showToast("Request submitted successfully!", "success");
        setReturnOpen(false);
        setReason("");
        setDetails("");
        await loadOrder();
      }
    } finally {
      setSubmittingReq(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 text-center text-xs text-neutral-500">
        Loading order details...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <XCircle className="mx-auto h-10 w-10 text-[#E50010]" />
        <h1 className="mt-4 text-xl font-bold uppercase">Order Unavailable</h1>
        <p className="mt-2 text-xs text-neutral-600">{error}</p>
        <Link
          href="/track-order"
          className="mt-6 inline-block bg-[#0A0A0A] px-6 py-3 text-xs font-bold text-[#F5F0E6] uppercase"
        >
          Lookup Another Order
        </Link>
      </div>
    );
  }

  const activeStepIdx = STEPS.indexOf(order.status);
  const canCancel = ["PENDING", "CONFIRMED", "PROCESSING"].includes(order.status);
  const canReturn = order.status === "DELIVERED";

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      {isSuccess && (
        <div className="mb-8 flex items-start gap-3 border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
          <div>
            <h2 className="text-sm font-bold uppercase">
              Order Confirmed — {order.orderNumber}
            </h2>
            <p className="mt-1 text-xs">
              A confirmation email & receipt has been dispatched to{" "}
              <strong>{order.email}</strong>.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-6">
        <div>
          <p className="text-[11px] font-bold tracking-[0.2em] text-neutral-500 uppercase">
            Order Tracking
          </p>
          <h1 className="mt-1 font-mono text-2xl font-bold">{order.orderNumber}</h1>
          <p className="mt-1 text-xs text-neutral-500">
            Placed on {new Date(order.createdAt).toLocaleString("en-IN")} · Payment:{" "}
            <strong>{order.paymentStatus}</strong> ({order.paymentMethod})
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {(order.isGift || order.giftWrap) && (
            <button
              type="button"
              onClick={() => setGiftReceiptMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 border px-4 py-2 text-xs font-semibold uppercase ${
                giftReceiptMode
                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-[#F5F0E6]"
                  : "border-neutral-300 hover:border-[#0A0A0A]"
              }`}
            >
              <Printer className="h-3.5 w-3.5" />
              {giftReceiptMode ? "Standard Receipt" : "Gift Receipt"}
            </button>
          )}
          <Link
            href={`/support?order=${encodeURIComponent(order.orderNumber)}`}
            className="inline-flex items-center gap-1.5 border border-neutral-300 px-4 py-2 text-xs font-semibold uppercase hover:border-[#0A0A0A]"
          >
            <LifeBuoy className="h-3.5 w-3.5" /> Report Issue
          </Link>
          {canCancel && (
            <button
              type="button"
              onClick={() => {
                setReqType("CANCELLATION");
                setReturnOpen(true);
              }}
              className="border border-[#E50010] px-4 py-2 text-xs font-semibold text-[#E50010] uppercase hover:bg-red-50"
            >
              Cancel Order
            </button>
          )}
          {canReturn && (
            <button
              type="button"
              onClick={() => {
                setReqType("RETURN");
                setReturnOpen(true);
              }}
              className="border border-[#0A0A0A] px-4 py-2 text-xs font-semibold uppercase hover:bg-neutral-100"
            >
              Request Return / Exchange
            </button>
          )}
        </div>
      </div>

      {/* Visual Stepper */}
      <div className="my-8 border border-neutral-200 p-6">
        {order.status === "CANCELLED" || order.status === "REFUNDED" ? (
          <div className="flex items-center gap-3 text-sm font-bold text-[#E50010] uppercase">
            <RefreshCw className="h-5 w-5" />
            Order Status: {order.status} (Payment: {order.paymentStatus})
          </div>
        ) : (
          <div className="grid grid-cols-5 gap-2">
            {STEPS.map((step, idx) => {
              const reached = idx <= activeStepIdx;
              return (
                <div key={step} className="flex flex-col items-center text-center">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                      reached
                        ? "bg-[#0A0A0A] text-[#F5F0E6]"
                        : "border border-neutral-300 text-neutral-400"
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <span
                    className={`mt-2 text-[10px] font-bold tracking-wider uppercase ${
                      reached ? "text-[#0A0A0A]" : "text-neutral-400"
                    }`}
                  >
                    {step}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {(order.trackingNumber || order.courierName) && (
          <div className="mt-5 flex items-center gap-3 border-t border-neutral-200 pt-4 text-xs">
            <Truck className="h-4 w-4 text-[#0A0A0A]" />
            <span>
              Shipped via <strong>{order.courierName || "Courier Partner"}</strong> ·
              Tracking ID:{" "}
              <span className="font-mono font-bold">{order.trackingNumber}</span>
            </span>
          </div>
        )}

        {order.fulfillmentType === "CLICK_AND_COLLECT" && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4 text-xs">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#0A0A0A]" />
              <span>
                Click &amp; Collect at{" "}
                <strong>{order.pickupStore?.name || "Flagship Store"}</strong> ·
                Status: <strong>{order.pickupStatus || "PREPARING"}</strong>
              </span>
            </div>
            {order.pickupCode && (
              <span className="bg-[#0A0A0A] px-3 py-1 font-mono text-xs font-bold text-[#F5F0E6]">
                PICKUP CODE: {order.pickupCode}
              </span>
            )}
          </div>
        )}
      </div>

      {giftReceiptMode && (
        <div className="mb-6 flex items-center justify-between border border-[#0A0A0A] bg-[#F5F0E6]/60 p-4 text-xs">
          <div>
            <p className="font-bold uppercase tracking-wider">
              Gift Receipt View (Prices Hidden)
            </p>
            <p className="text-neutral-600">
              Recipient copy ready to print or forward without revealing payment totals.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="bg-[#0A0A0A] px-4 py-2 text-[11px] font-bold text-[#F5F0E6] uppercase"
          >
            Print Copy
          </button>
        </div>
      )}

      {/* Items & Totals */}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
        <div className="md:col-span-8 space-y-4">
          <h2 className="text-xs font-bold tracking-[0.16em] uppercase">
            Items ({order.items.length})
          </h2>
          <div className="divide-y divide-neutral-200 border border-neutral-200">
            {order.items.map((item) => (
              <div key={item.id} className="flex items-center gap-4 p-4 text-xs">
                <img
                  src={item.imageUrl || "/images/prod-burgundy-sweatshirt.jpg"}
                  alt={item.title}
                  className="h-20 w-16 bg-[#F7F7F5] object-cover"
                />
                <div className="flex-1">
                  <p className="font-bold">{item.title}</p>
                  <p className="text-neutral-500">
                    {item.colorName} · Size {item.sizeName} · Qty {item.quantity}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-neutral-400">
                    {item.sku}
                  </p>
                </div>
                <span className="font-bold">
                  {giftReceiptMode ? "GIFT ITEM" : formatPrice(item.totalPrice)}
                </span>
              </div>
            ))}
          </div>

          {order.returns.length > 0 && (
            <div className="border border-neutral-200 bg-neutral-50 p-4">
              <h3 className="text-xs font-bold uppercase">
                Return / Cancellation Requests
              </h3>
              <div className="mt-2 space-y-2">
                {order.returns.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between text-xs border-t pt-2"
                  >
                    <div>
                      <span className="font-bold">{r.type}</span> — {r.reason}
                    </div>
                    <span className="bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-bold text-[#F5F0E6]">
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="md:col-span-4 space-y-6">
          <div className="border border-neutral-200 p-5 text-xs">
            <h3 className="font-bold tracking-wider uppercase flex items-center gap-1.5">
              {order.fulfillmentType === "CLICK_AND_COLLECT" ? (
                <>
                  <MapPin className="h-4 w-4" /> Store Pickup Location
                </>
              ) : (
                <>
                  <Package className="h-4 w-4" /> Delivery Address
                </>
              )}
            </h3>
            {order.fulfillmentType === "CLICK_AND_COLLECT" && order.pickupStore ? (
              <div className="mt-3 space-y-1">
                <p className="font-semibold">{order.pickupStore.name}</p>
                <p className="text-neutral-600">{order.pickupStore.address}</p>
                <p className="text-neutral-600">{order.pickupStore.city}</p>
                <p className="text-neutral-500">{order.pickupStore.openingHours}</p>
              </div>
            ) : (
              <>
                <p className="mt-3 font-semibold">{order.shippingFullName}</p>
                <p className="text-neutral-600">{order.shippingLine1}</p>
                {order.shippingLine2 && (
                  <p className="text-neutral-600">{order.shippingLine2}</p>
                )}
                <p className="text-neutral-600">
                  {order.shippingCity}, {order.shippingState} — {order.shippingPostalCode}
                </p>
                <p className="mt-1 text-neutral-500">{order.shippingPhone}</p>
              </>
            )}
          </div>

          {(order.isGift || order.giftWrap || order.giftMessage) && (
            <div className="border border-neutral-200 bg-[#F5F0E6]/45 p-5 text-xs space-y-1.5">
              <h3 className="font-bold tracking-wider uppercase flex items-center gap-1.5">
                <Gift className="h-4 w-4" /> Gift Order Details
              </h3>
              {order.giftWrap && (
                <p className="font-semibold text-emerald-700">
                  Signature Linen Gift Wrap Included
                </p>
              )}
              {order.giftMessage && (
                <p className="italic text-neutral-700">&ldquo;{order.giftMessage}&rdquo;</p>
              )}
            </div>
          )}

          {!giftReceiptMode && (
            <div className="border border-neutral-200 bg-[#F7F7F5] p-5 text-xs space-y-2">
              <h3 className="font-bold tracking-wider uppercase">Payment Summary</h3>
              <div className="flex justify-between pt-2">
                <span>Subtotal</span>
                <span>{formatPrice(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-[#E50010]">
                  <span>Discount</span>
                  <span>-{formatPrice(order.discountAmount)}</span>
                </div>
              )}
              {(order.giftWrapCost ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span>Gift Wrap</span>
                  <span>{formatPrice(order.giftWrapCost!)}</span>
                </div>
              )}
              {(order.giftCardAmount ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Gift Card Redeemed</span>
                  <span>-{formatPrice(order.giftCardAmount!)}</span>
                </div>
              )}
              {(order.loyaltyPointsUsed ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Loyalty Points Redeemed</span>
                  <span>-{formatPrice(order.loyaltyDiscount ?? order.loyaltyPointsUsed!)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span>
                  {order.shippingCost === 0 ? "FREE" : formatPrice(order.shippingCost)}
                </span>
              </div>
              <div className="flex justify-between text-neutral-500">
                <span>GST Included</span>
                <span>{formatPrice(order.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-neutral-300 pt-2 text-sm font-bold">
                <span>Total</span>
                <span>{formatPrice(order.totalAmount)}</span>
              </div>
              {(order.loyaltyPointsEarned ?? 0) > 0 && (
                <p className="pt-1 text-[11px] font-semibold text-emerald-700">
                  Circle Points Earned: +{order.loyaltyPointsEarned} pts
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Return / Cancellation Modal */}
      {returnOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleReturnSubmit}
            className="w-full max-w-md bg-white p-6 shadow-2xl space-y-4"
          >
            <h3 className="text-sm font-bold uppercase tracking-wider">
              Submit {reqType} Request
            </h3>
            <select
              value={reqType}
              onChange={(e) =>
                setReqType(e.target.value as "RETURN" | "CANCELLATION" | "EXCHANGE")
              }
              className="w-full border border-neutral-300 px-3 py-2 text-xs"
            >
              {canCancel && <option value="CANCELLATION">Cancel Order</option>}
              {canReturn && <option value="RETURN">Return & Refund</option>}
              {canReturn && <option value="EXCHANGE">Size Exchange</option>}
            </select>
            <input
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason (e.g. Size too large, Changed mind) *"
              className="w-full border border-neutral-300 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
            />
            <textarea
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Additional notes (optional)"
              className="w-full border border-neutral-300 px-3 py-2 text-xs outline-none focus:border-[#0A0A0A]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturnOpen(false)}
                className="border border-neutral-300 px-4 py-2 text-xs font-semibold uppercase"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={submittingReq}
                className="bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-[#F5F0E6] uppercase"
              >
                {submittingReq ? "Submitting..." : "Confirm Request"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function OrderTrackingDetailPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-xs">Loading order...</div>}>
      <OrderTrackingInner />
    </Suspense>
  );
}
