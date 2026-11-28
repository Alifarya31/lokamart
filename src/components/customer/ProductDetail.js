"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import QuantityStepper from "@/components/customer/QuantityStepper";
import StockBadge from "@/components/seller/StockBadge";
import { DEFAULT_PRODUCT_IMAGE } from "@/constants/images";
import { useAuth } from "@/contexts/AuthContext";
import useCart from "@/hooks/useCart";
import { addToCart } from "@/lib/cart";
import { validateAddToCart } from "@/lib/cartMath";
import { formatRupiah } from "@/lib/formatRupiah";
import { getProduct } from "@/lib/products";

function BackLink() {
  return (
    <Link
      href="/dashboard"
      className="inline-flex items-center gap-2 self-start rounded-xl px-1 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
    >
      <Icon name="arrow_back" className="h-[18px] w-[18px]" />
      Back to dashboard
    </Link>
  );
}

// Product detail + add to cart (section e).
export default function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { items } = useCart();
  const [state, setState] = useState({ loading: true, product: null, error: "" });
  const [quantity, setQuantity] = useState("1");
  const [error, setError] = useState("");
  const [added, setAdded] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let active = true;
    getProduct(id)
      .then((product) => active && setState({ loading: false, product, error: "" }))
      .catch(() => active && setState({ loading: false, product: null, error: "This product could not be loaded. Refresh the page to try again." }));
    return () => {
      active = false;
    };
  }, [id]);

  const { product } = state;
  const inCart = items.find((item) => item.productId === id)?.quantity ?? 0;
  const amount = Number(quantity) || 0;

  const changeQuantity = (value) => {
    setQuantity(String(value));
    setError("");
    setAdded("");
  };

  const handleAdd = async () => {
    const message = validateAddToCart({ quantity, stock: product.stock, inCart });
    setError(message);
    setAdded("");
    if (message) return;
    setAdding(true);
    try {
      await addToCart(user.uid, product.id, Number(quantity));
      setAdded(`${Number(quantity)} × ${product.name} added to your cart.`);
      setQuantity("1");
    } catch (addError) {
      setError(addError.code ? "This product could not be added to your cart. Try again." : addError.message);
    } finally {
      setAdding(false);
    }
  };

  if (state.loading) {
    return (
      <main className="mx-auto w-full max-w-content flex-1 px-4 py-8 md:px-6">
        <div role="status" aria-label="Loading product" className="grid gap-10 md:grid-cols-2">
          <div className="aspect-square animate-pulse rounded-xl bg-surface" />
          <div className="flex flex-col gap-4">
            <div className="h-8 w-3/4 animate-pulse rounded-md bg-surface" />
            <div className="h-6 w-1/3 animate-pulse rounded-md bg-surface" />
            <div className="h-24 animate-pulse rounded-md bg-surface" />
          </div>
        </div>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="mx-auto flex w-full max-w-content flex-1 flex-col gap-6 px-4 py-8 md:px-6">
        <BackLink />
        <div className="flex flex-col items-center gap-3 rounded-xl bg-surface px-6 py-16 text-center">
          <Icon name="inventory_2" className="h-10 w-10 text-muted" />
          <h1 className="text-xl font-semibold text-ink">{state.error ? "Something went wrong" : "Product not found"}</h1>
          <p className="max-w-sm text-sm text-muted">{state.error || "This product may have been removed by the seller."}</p>
        </div>
      </main>
    );
  }

  const outOfStock = product.stock <= 0;

  return (
    <main className="mx-auto flex w-full max-w-content flex-1 flex-col gap-6 px-4 py-8 md:px-6">
      <BackLink />

      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <div className="aspect-square overflow-hidden rounded-xl border border-line bg-surface shadow-card">
          {/* eslint-disable-next-line @next/next/no-img-element -- seller image URLs are arbitrary */}
          <img src={product.imageUrl || DEFAULT_PRODUCT_IMAGE} alt={product.name} className="h-full w-full object-cover" />
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <span className="self-start rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-muted">
              {product.category}
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-ink">{product.name}</h1>
            <p className="text-2xl font-bold text-primary">{formatRupiah(product.price)}</p>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>
                Stock: <span className="font-semibold text-ink">{product.stock}</span>
              </span>
              <StockBadge stock={product.stock} />
            </div>
          </div>

          <section aria-label="Description" className="rounded-xl bg-surface p-5">
            <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">Description</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-ink">{product.description}</p>
          </section>

          <section aria-label="Add to cart" className="flex flex-col gap-4 rounded-xl border border-line p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink">Quantity</span>
                <QuantityStepper
                  value={quantity}
                  onChange={changeQuantity}
                  onDecrease={() => changeQuantity(Math.max(amount - 1, 1))}
                  onIncrease={() => changeQuantity(amount + 1)}
                  canDecrease={amount > 1}
                  canIncrease={amount + inCart < product.stock}
                  disabled={outOfStock}
                />
              </div>
              {inCart > 0 && <p className="text-xs text-muted">{inCart} already in your cart</p>}
            </div>

            {error && (
              <p role="alert" className="flex items-center gap-2 text-sm text-danger">
                <Icon name="error" className="h-[18px] w-[18px]" />
                {error}
              </p>
            )}
            {added && (
              <p role="status" className="flex flex-wrap items-center gap-2 text-sm font-medium text-primary">
                <Icon name="check_circle" className="h-[18px] w-[18px]" />
                {added}
                <Link href="/cart" className="font-semibold underline">
                  View cart
                </Link>
              </p>
            )}

            <Button onClick={handleAdd} disabled={outOfStock || adding} className="w-full">
              <Icon name="add_shopping_cart" />
              {outOfStock ? "Out of stock" : adding ? "Adding…" : "Add to cart"}
            </Button>
          </section>
        </div>
      </div>
    </main>
  );
}
