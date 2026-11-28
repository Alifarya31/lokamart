import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

// Pending server timestamps read as an estimate instead of null, so a new product sorts first right away.
const toProduct = (snapshot) => ({ id: snapshot.id, ...snapshot.data({ serverTimestamps: "estimate" }) });

const createdAtMillis = (product) => product.createdAt?.toMillis?.() ?? 0;

// Newest first. Sorted here instead of with orderBy, so no composite Firestore index is needed.
export const sortNewestFirst = (products) =>
  [...products].sort((a, b) => createdAtMillis(b) - createdAtMillis(a));

// Section c "The products displayed must be my own": only products whose sellerId is this seller.
// Live listener, so adding and deleting update the list without reloading the page.
export const subscribeSellerProducts = (sellerId, onChange, onError) =>
  onSnapshot(
    query(collection(db, "products"), where("sellerId", "==", sellerId)),
    (snapshot) => onChange(sortNewestFirst(snapshot.docs.map(toProduct))),
    onError
  );

export const addProduct = (sellerId, { name, category, price, stock, description, imageUrl }) =>
  addDoc(collection(db, "products"), {
    sellerId,
    name,
    category,
    price,
    stock,
    description,
    imageUrl: imageUrl || "",
    createdAt: serverTimestamp(),
  });

// Deletes several products in one atomic batch (section c "Multiple products can be deleted at once").
export const deleteProducts = async (ids) => {
  const batch = writeBatch(db);
  ids.forEach((id) => batch.delete(doc(db, "products", id)));
  await batch.commit();
};

export const getAllProducts = async () => {
  const snapshot = await getDocs(collection(db, "products"));
  return sortNewestFirst(snapshot.docs.map(toProduct));
};

export const getProduct = async (id) => {
  const snapshot = await getDoc(doc(db, "products", id));
  return snapshot.exists() ? toProduct(snapshot) : null;
};

// Section d "Random 10 products to show as recommended product" (Fisher–Yates shuffle, then take n).
export const pickRandom = (items, count, random = Math.random) => {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
};
