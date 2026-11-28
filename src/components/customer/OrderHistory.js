"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { DEFAULT_PRODUCT_IMAGE } from "@/constants/images";
import { useAuth } from "@/contexts/AuthContext";
import { formatRupiah } from "@/lib/formatRupiah";
import { formatOrderDate, lineTotal, subscribeOrders } from "@/lib/orders";

// Order history (section g): one card per order ID with its date, lines and total.
export default function OrderHistory() {
  const { user } = useAuth();
  const uid = user.uid;
  const [state, setState] = useState({ loading: true, orders: [], error: "" });
  // The cart sends customers here with ?placed=1 after a purchase. This page only renders in the browser
  // (after the auth check), so reading the URL directly is safe.
  const [justPlaced] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("placed")
  );

  useEffect(() => {
    if (justPlaced) window.history.replaceState(null, "", "/orders"); // a refresh won't show the message again
  }, [justPlaced]);

  useEffect(
    () =>
      subscribeOrders(
        uid,
        (orders) => setState({ loading: false, orders, error: "" }),
        () => setState({ loading: false, orders: [], error: "Your orders could not be loaded. Refresh the page to try again." })
      ),
    [uid]
  );

  return (
    <main className="flex-1 bg-surface">
      <div className="mx-auto flex max-w-content flex-col gap-6 px-4 pb-16 pt-8 md:px-6">
        <header>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">Your account</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Order history</h1>
        </header>

        {justPlaced && (
          <p role="status" className="flex items-center gap-2 rounded-xl bg-primary/10 px-4 py-3 text-sm font-medium text-primary">
            <Icon name="check_circle" />
            Thank you! Your order has been placed.
          </p>
        )}
        {state.error && (
          <p role="alert" className="flex items-center gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
            <Icon name="error" />
            {state.error}
          </p>
        )}

        {state.loading ? (
          <div role="status" aria-label="Loading orders" className="flex flex-col gap-4">
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className="h-48 animate-pulse rounded-xl bg-white" />
            ))}
          </div>
        ) : state.orders.length === 0 && !state.error ? (
          <div className="flex flex-col items-center gap-3 rounded-xl bg-white px-6 py-16 text-center shadow-card">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Icon name="receipt_long" className="h-6 w-6" />
            </span>
            <p className="text-base font-semibold text-ink">No orders yet</p>
            <p className="max-w-sm text-sm text-muted">When you buy something, it shows up here.</p>
            <Link
              href="/dashboard"
              className="mt-2 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Start shopping
            </Link>
          </div>
        ) : (
          <ul aria-label="Orders" className="flex flex-col gap-6">
            {state.orders.map((order) => (
              <li key={order.id}>
                <article aria-label={`Order ${order.id}`} className="overflow-hidden rounded-xl bg-white shadow-card">
                  <header className="flex flex-col gap-2 border-b border-line bg-white px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Icon name="receipt_long" />
                      </span>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wider text-muted">Order ID</p>
                        <p className="font-mono text-sm font-semibold text-ink">{order.id}</p>
                      </div>
                    </div>
                    <p className="text-sm text-muted">
                      Ordered on <time dateTime={order.createdAt?.toISOString()}>{formatOrderDate(order.createdAt)}</time>
                    </p>
                  </header>

                  <ul aria-label="Products in this order" className="divide-y divide-line">
                    {order.items.map((item) => (
                      <li key={item.productId} className="flex items-center gap-4 px-6 py-4">
                        {/* eslint-disable-next-line @next/next/no-img-element -- seller image URLs are arbitrary */}
                        <img src={item.imageUrl || DEFAULT_PRODUCT_IMAGE} alt={item.name} className="h-16 w-16 shrink-0 rounded-lg bg-surface object-cover" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink">{item.name}</p>
                          <p className="text-sm text-muted">
                            Qty {item.quantity} × {formatRupiah(item.price)}
                          </p>
                        </div>
                        <p className="text-right font-bold text-ink">{formatRupiah(lineTotal(item))}</p>
                      </li>
                    ))}
                  </ul>

                  <footer className="flex items-center justify-between bg-surface px-6 py-4">
                    <span className="text-sm font-medium text-muted">Order total</span>
                    <span className="text-lg font-bold text-ink">{formatRupiah(order.total)}</span>
                  </footer>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
