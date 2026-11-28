"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import ProductCard from "@/components/ProductCard";
import { useAuth } from "@/contexts/AuthContext";
import { getAllProducts, pickRandom } from "@/lib/products";

export const RECOMMENDED_COUNT = 10;

function SectionHeading({ eyebrow, title, description, count }) {
  return (
    <div className="mb-5 flex flex-col gap-1">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-primary" />
        {eyebrow}
      </p>
      <div className="flex items-baseline gap-3">
        <h2 className="text-2xl font-bold tracking-tight text-ink">{title}</h2>
        {count !== undefined && <span className="text-sm text-muted">{count} items</span>}
      </div>
      <p className="text-sm text-muted">{description}</p>
    </div>
  );
}

// Customer dashboard (section d): 10 random recommended products + the full product list.
export default function CustomerDashboard() {
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, error: "", products: [], recommended: [] });

  useEffect(() => {
    let active = true;
    getAllProducts()
      .then((products) => {
        // Picked once per visit, so the row doesn't reshuffle while the customer is looking at it.
        if (active) setState({ loading: false, error: "", products, recommended: pickRandom(products, RECOMMENDED_COUNT) });
      })
      .catch(() => {
        if (active) setState({ loading: false, error: "Products could not be loaded. Refresh the page to try again.", products: [], recommended: [] });
      });
    return () => {
      active = false;
    };
  }, []);

  const name = user?.email?.split("@")[0];

  return (
    <main className="flex-1 bg-surface">
      <div className="mx-auto flex max-w-content flex-col gap-12 px-4 pb-16 pt-8 md:px-6">
        <section className="relative overflow-hidden rounded-xl bg-primary px-6 py-10 text-white shadow-card md:px-10 md:py-14">
          <div aria-hidden="true" className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10" />
          <div aria-hidden="true" className="absolute -bottom-24 right-24 h-56 w-56 rounded-full bg-[#9cf2e8]/20" />
          <div className="relative max-w-xl">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#9cf2e8]" />
              Welcome to LokaMart
            </p>
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
              {name ? `Welcome back, ${name}.` : "Welcome back."}
            </h1>
            <p className="mt-3 text-sm text-white/80 md:text-base">
              Discover products from independent sellers, add your favourites to the cart and check out in a few clicks.
            </p>
          </div>
        </section>

        {state.error && (
          <p role="alert" className="flex items-center gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
            <Icon name="error" />
            {state.error}
          </p>
        )}

        {state.loading ? (
          <div role="status" aria-label="Loading products" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="aspect-[4/5] animate-pulse rounded-xl bg-white" />
            ))}
          </div>
        ) : !state.error && state.products.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl bg-white px-6 py-16 text-center shadow-card">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Icon name="storefront" className="h-6 w-6" />
            </span>
            <p className="text-base font-semibold text-ink">No products yet</p>
            <p className="max-w-sm text-sm text-muted">Sellers haven&apos;t listed anything yet. Check back soon.</p>
          </div>
        ) : (
          state.products.length > 0 && (
            <>
              <section aria-label="Recommended for you">
                <SectionHeading
                  eyebrow="Picked for you"
                  title="Recommended for you"
                  description="A fresh selection of products every time you visit."
                />
                <ul aria-label="Recommended products" className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
                  {state.recommended.map((product) => (
                    <li key={product.id} className="w-44 shrink-0 snap-start md:w-52">
                      <ProductCard product={product} />
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-label="All products">
                <SectionHeading
                  eyebrow="The full catalogue"
                  title="All products"
                  description="Everything available on LokaMart right now."
                  count={state.products.length}
                />
                <ul aria-label="Product list" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                  {state.products.map((product) => (
                    <li key={product.id}>
                      <ProductCard product={product} />
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )
        )}
      </div>
    </main>
  );
}
