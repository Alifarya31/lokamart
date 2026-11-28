"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { subscribeCart } from "@/lib/cart";

// Live cart items of the logged-in customer: { items: [{ productId, quantity }], loading, error }.
export default function useCart() {
  const { user } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState({ uid: null, items: [], error: "" });

  useEffect(() => {
    if (!uid) return undefined;
    return subscribeCart(
      uid,
      (items) => setState({ uid, items, error: "" }),
      () => setState({ uid, items: [], error: "Your cart could not be loaded. Refresh the page to try again." })
    );
  }, [uid]);

  // Until the first snapshot for this user arrives, the cart is still loading.
  const loading = Boolean(uid) && state.uid !== uid;
  return { items: loading ? [] : state.items, loading, error: state.error };
}
