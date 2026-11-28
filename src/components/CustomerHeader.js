"use client";

import Header from "@/components/Header";
import useCart from "@/hooks/useCart";
import { countCartItems } from "@/lib/cartMath";

// Customer Header with a live cart badge (total units in the cart).
export default function CustomerHeader({ onLogout }) {
  const { items } = useCart();
  return <Header role="customer" cartCount={countCartItems(items)} onLogout={onLogout} />;
}
