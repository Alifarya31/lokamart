import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { isLinePurchasable, validateAddToCart } from "@/lib/cartMath";

const itemsCollection = (uid) => collection(db, "carts", uid, "items");
const itemRef = (uid, productId) => doc(db, "carts", uid, "items", productId);

// Live cart: [{ productId, quantity }], oldest first.
export const subscribeCart = (uid, onChange, onError) =>
  onSnapshot(
    itemsCollection(uid),
    (snapshot) => {
      const items = snapshot.docs.map((item) => {
        const data = item.data({ serverTimestamps: "estimate" });
        return { productId: item.id, quantity: data.quantity, addedAt: data.addedAt?.toMillis?.() ?? 0 };
      });
      onChange(items.sort((a, b) => a.addedAt - b.addedAt));
    },
    onError
  );

// Section e "Add to cart". Runs in a transaction so the stock check uses the latest stock and cart amount.
export const addToCart = (uid, productId, quantity) =>
  runTransaction(db, async (transaction) => {
    const productSnapshot = await transaction.get(doc(db, "products", productId));
    if (!productSnapshot.exists()) throw new Error("This product is no longer available.");
    const itemSnapshot = await transaction.get(itemRef(uid, productId));
    const inCart = itemSnapshot.exists() ? itemSnapshot.data().quantity : 0;

    const error = validateAddToCart({ quantity, stock: productSnapshot.data().stock, inCart });
    if (error) throw new Error(error);

    transaction.set(itemRef(uid, productId), {
      quantity: inCart + Number(quantity),
      addedAt: itemSnapshot.exists() ? itemSnapshot.data().addedAt : serverTimestamp(),
    });
  });

// Section f "Update product quantity": 0 or less removes the product from the cart.
export const setCartQuantity = (uid, productId, quantity) =>
  quantity <= 0 ? deleteDoc(itemRef(uid, productId)) : setDoc(itemRef(uid, productId), { quantity }, { merge: true });

export const removeFromCart = (uid, productId) => deleteDoc(itemRef(uid, productId));

// Section f "Purchase". One transaction: re-check stock for every item, decrease stock, create the order
// (with a copy of each product, see CLAUDE.md data model) and clear the cart. Nothing is written if any
// item is no longer purchasable. Resolves to the new order id.
export const purchaseCart = async (uid) => {
  const cartSnapshot = await getDocs(itemsCollection(uid));
  if (cartSnapshot.empty) throw new Error("Your cart is empty.");
  const productIds = cartSnapshot.docs.map((item) => item.id);
  const orderRef = doc(collection(db, "orders"));

  await runTransaction(db, async (transaction) => {
    const lines = [];
    for (const productId of productIds) {
      const itemSnapshot = await transaction.get(itemRef(uid, productId));
      const productSnapshot = await transaction.get(doc(db, "products", productId));
      if (!itemSnapshot.exists()) continue;
      const quantity = itemSnapshot.data().quantity;
      const product = productSnapshot.exists() ? { id: productId, ...productSnapshot.data() } : null;
      if (!isLinePurchasable(product, quantity)) {
        throw new Error("Some products in your cart don't have enough stock. Update your cart and try again.");
      }
      lines.push({ product, quantity });
    }
    if (lines.length === 0) throw new Error("Your cart is empty.");

    const items = lines.map(({ product, quantity }) => ({
      productId: product.id,
      name: product.name,
      imageUrl: product.imageUrl || "",
      price: product.price,
      quantity,
    }));

    lines.forEach(({ product, quantity }) =>
      transaction.update(doc(db, "products", product.id), { stock: product.stock - quantity })
    );
    transaction.set(orderRef, {
      customerId: uid,
      createdAt: serverTimestamp(),
      total: items.reduce((total, item) => total + item.price * item.quantity, 0),
      items,
    });
    productIds.forEach((productId) => transaction.delete(itemRef(uid, productId)));
  });

  return orderRef.id;
};
