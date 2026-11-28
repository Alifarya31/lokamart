import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";

const toOrder = (snapshot) => {
  const data = snapshot.data({ serverTimestamps: "estimate" });
  return { id: snapshot.id, ...data, createdAt: data.createdAt?.toDate?.() ?? null };
};

// The customer's own orders, newest first (sorted here so no composite index is needed).
export const subscribeOrders = (customerId, onChange, onError) =>
  onSnapshot(
    query(collection(db, "orders"), where("customerId", "==", customerId)),
    (snapshot) =>
      onChange(
        snapshot.docs.map(toOrder).sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
      ),
    onError
  );

export const formatOrderDate = (date) =>
  date
    ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(date)
    : "Just now";

export const lineTotal = (item) => item.price * item.quantity;
