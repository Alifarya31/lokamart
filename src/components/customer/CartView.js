"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import QuantityStepper from "@/components/customer/QuantityStepper";
import { DEFAULT_PRODUCT_IMAGE } from "@/constants/images";
import { useAuth } from "@/contexts/AuthContext";
import useCart from "@/hooks/useCart";
import { purchaseCart, removeFromCart, setCartQuantity } from "@/lib/cart";
import { buildCartLines, canIncrease, canPurchase, cartTotal } from "@/lib/cartMath";
import { formatRupiah } from "@/lib/formatRupiah";
import { getProduct } from "@/lib/products";

function stockProblem(line) {
  if (!line.product) return "This product is no longer available. Remove it to continue.";
  if (line.product.stock <= 0) return "Out of stock. Remove it to continue.";
  return `Insufficient stock: only ${line.product.stock} left. Lower the quantity to continue.`;
}

// Cart (section f): view lines, change quantities, remove items, purchase.
export default function CartView() {
  const router = useRouter();
  const { user } = useAuth();
  const { items, loading: cartLoading, error: cartError } = useCart();
  const [productsById, setProductsById] = useState({});
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState("");
  const [purchasing, setPurchasing] = useState(false);
  const [error, setError] = useState("");

  const idsKey = items.map((item) => item.productId).sort().join(",");

  // Load the current product data (price, stock) for every product in the cart.
  useEffect(() => {
    if (!idsKey) return undefined;
    let active = true;
    const ids = idsKey.split(",");
    Promise.all(ids.map((id) => getProduct(id).then((product) => [id, product])))
      .then((entries) => active && setProductsById(Object.fromEntries(entries)))
      .catch(() => active && setError("Product details could not be loaded. Refresh the page to try again."));
    return () => {
      active = false;
    };
  }, [idsKey, reloadKey]);

  const productsLoading = items.some((item) => !(item.productId in productsById));
  const lines = useMemo(() => buildCartLines(items, productsById), [items, productsById]);
  const total = cartTotal(lines);
  const purchasable = canPurchase(lines);
  const blocked = lines.filter((line) => !line.purchasable).length;

  const run = useCallback(async (productId, action) => {
    setBusyId(productId);
    setError("");
    try {
      await action();
    } catch {
      setError("Your cart could not be updated. Try again.");
    } finally {
      setBusyId("");
    }
  }, []);

  const handlePurchase = async () => {
    setPurchasing(true);
    setError("");
    try {
      await purchaseCart(user.uid);
      router.push("/orders?placed=1");
    } catch (purchaseError) {
      setError(purchaseError.code ? "The purchase could not be completed. Try again." : purchaseError.message);
      setReloadKey((key) => key + 1); // stock may have changed: refresh it so the problem lines are highlighted
      setPurchasing(false);
    }
  };

  if (cartLoading || productsLoading) {
    return (
      <main className="mx-auto w-full max-w-content flex-1 px-4 py-8 md:px-6">
        <div role="status" aria-label="Loading cart" className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="flex flex-col gap-4">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl bg-surface" />
            ))}
          </div>
          <div className="h-56 animate-pulse rounded-xl bg-surface" />
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-surface">
      <div className="mx-auto flex max-w-content flex-col gap-6 px-4 pb-16 pt-8 md:px-6">
        <header>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">Checkout</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Shopping cart</h1>
        </header>

        {(error || cartError) && (
          <p role="alert" className="flex items-center gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
            <Icon name="error" />
            {error || cartError}
          </p>
        )}

        {lines.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl bg-white px-6 py-16 text-center shadow-card">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Icon name="shopping_bag" className="h-6 w-6" />
            </span>
            <p className="text-base font-semibold text-ink">Your cart is empty</p>
            <p className="max-w-sm text-sm text-muted">Browse the catalogue and add something you like.</p>
            <Link
              href="/dashboard"
              className="mt-2 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Continue shopping
            </Link>
          </div>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
            <ul aria-label="Cart items" className="flex flex-col gap-4">
              {lines.map((line) => {
                const { product } = line;
                const busy = busyId === line.productId || purchasing;
                return (
                  <li
                    key={line.productId}
                    data-insufficient={line.purchasable ? undefined : "true"}
                    className={`flex flex-col gap-4 rounded-xl border-2 bg-white p-4 shadow-card sm:flex-row sm:items-center ${
                      line.purchasable ? "border-transparent" : "border-danger"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- seller image URLs are arbitrary */}
                    <img
                      src={product?.imageUrl || DEFAULT_PRODUCT_IMAGE}
                      alt={product?.name ?? "Unavailable product"}
                      className="h-20 w-20 shrink-0 rounded-lg bg-surface object-cover"
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      {product ? (
                        <Link href={`/products/${line.productId}`} className="truncate text-base font-semibold text-ink hover:text-primary">
                          {product.name}
                        </Link>
                      ) : (
                        <span className="text-base font-semibold text-muted">Unavailable product</span>
                      )}
                      {product && <span className="text-sm text-muted">{formatRupiah(product.price)} each</span>}
                      {!line.purchasable && (
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-danger">
                          <Icon name="warning" className="h-4 w-4" />
                          {stockProblem(line)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <QuantityStepper
                        label={`Quantity of ${product?.name ?? "unavailable product"}`}
                        value={line.quantity}
                        onDecrease={() => run(line.productId, () => setCartQuantity(user.uid, line.productId, line.quantity - 1))}
                        onIncrease={() => run(line.productId, () => setCartQuantity(user.uid, line.productId, line.quantity + 1))}
                        canIncrease={canIncrease(line)}
                        disabled={busy}
                      />
                      <p className="w-32 text-right text-base font-bold text-ink" aria-label={`Line total ${formatRupiah(line.lineTotal)}`}>
                        {formatRupiah(line.lineTotal)}
                      </p>
                      <button
                        type="button"
                        aria-label={`Remove ${product?.name ?? "unavailable product"} from cart`}
                        onClick={() => run(line.productId, () => removeFromCart(user.uid, line.productId))}
                        disabled={busy}
                        className="rounded-lg p-2 text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-40"
                      >
                        <Icon name="delete" className="h-5 w-5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <aside aria-label="Order summary" className="flex flex-col gap-4 rounded-xl bg-white p-6 shadow-card lg:sticky lg:top-28">
              <h2 className="text-lg font-semibold text-ink">Order summary</h2>
              <dl className="flex flex-col gap-2 text-sm">
                <div className="flex justify-between text-muted">
                  <dt>Items</dt>
                  <dd>{lines.reduce((count, line) => count + line.quantity, 0)}</dd>
                </div>
                <div className="flex justify-between border-t border-line pt-3 text-base font-bold text-ink">
                  <dt>Total</dt>
                  <dd data-testid="cart-total">{formatRupiah(total)}</dd>
                </div>
              </dl>
              {!purchasable && blocked > 0 && (
                <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger">
                  Fix {blocked === 1 ? "the highlighted item" : `the ${blocked} highlighted items`} to continue.
                </p>
              )}
              <Button onClick={handlePurchase} disabled={!purchasable || purchasing} className="w-full">
                {purchasing ? "Placing order…" : "Purchase"}
                {!purchasing && <Icon name="arrow_forward" className="h-[18px] w-[18px]" />}
              </Button>
              <Link href="/dashboard" className="text-center text-sm font-semibold text-primary hover:underline">
                Continue shopping
              </Link>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
