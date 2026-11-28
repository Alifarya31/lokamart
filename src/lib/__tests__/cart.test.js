import { deleteDoc, getDocs, runTransaction, setDoc } from "firebase/firestore";
import { addToCart, purchaseCart, setCartQuantity } from "@/lib/cart";

jest.mock("@/lib/firebase", () => ({ db: "db" }));
jest.mock("firebase/firestore", () => ({
  collection: jest.fn((db, ...path) => path.join("/")),
  doc: jest.fn((base, ...path) => {
    // doc(collection) → new auto-id doc; doc(db, ...path) → path string
    if (path.length === 0) return { id: "new-order", path: `${base}/new-order` };
    return path.join("/");
  }),
  deleteDoc: jest.fn(),
  getDocs: jest.fn(),
  onSnapshot: jest.fn(),
  runTransaction: jest.fn(),
  serverTimestamp: jest.fn(() => "NOW"),
  setDoc: jest.fn(),
}));

const snap = (data) => ({ exists: () => data !== null, data: () => data });

// A fake transaction over an in-memory set of documents that records every write.
const fakeTransaction = (docs) => {
  const writes = [];
  runTransaction.mockImplementation(async (db, update) => {
    const transaction = {
      get: async (ref) => snap(docs[ref] ?? null),
      set: (ref, data) => writes.push(["set", typeof ref === "string" ? ref : ref.path, data]),
      update: (ref, data) => writes.push(["update", ref, data]),
      delete: (ref) => writes.push(["delete", ref]),
    };
    await update(transaction);
  });
  return writes;
};

beforeEach(() => jest.clearAllMocks());

describe("setCartQuantity", () => {
  it("deletes the cart item when the quantity reaches zero", async () => {
    await setCartQuantity("c1", "mug", 0);
    expect(deleteDoc).toHaveBeenCalledWith("carts/c1/items/mug");
    expect(setDoc).not.toHaveBeenCalled();
  });

  it("saves a positive quantity", async () => {
    await setCartQuantity("c1", "mug", 3);
    expect(setDoc).toHaveBeenCalledWith("carts/c1/items/mug", { quantity: 3 }, { merge: true });
  });
});

describe("addToCart", () => {
  it("adds to the existing cart quantity when stock allows", async () => {
    const writes = fakeTransaction({ "products/mug": { stock: 5 }, "carts/c1/items/mug": { quantity: 2, addedAt: "EARLIER" } });
    await addToCart("c1", "mug", 3);
    expect(writes).toEqual([["set", "carts/c1/items/mug", { quantity: 5, addedAt: "EARLIER" }]]);
  });

  it("rejects when cart + new quantity exceeds the stock", async () => {
    const writes = fakeTransaction({ "products/mug": { stock: 5 }, "carts/c1/items/mug": { quantity: 4 } });
    await expect(addToCart("c1", "mug", 2)).rejects.toThrow("Not enough stock");
    expect(writes).toEqual([]);
  });
});

describe("purchaseCart", () => {
  beforeEach(() => {
    getDocs.mockResolvedValue({ empty: false, docs: [{ id: "mug" }, { id: "towel" }] });
  });

  it("decreases stock, creates the order with product copies and clears the cart in one transaction", async () => {
    const writes = fakeTransaction({
      "carts/c1/items/mug": { quantity: 2 },
      "carts/c1/items/towel": { quantity: 1 },
      "products/mug": { name: "Stoneware Mug", price: 85000, stock: 5, imageUrl: "https://img.example/mug.jpg" },
      "products/towel": { name: "Waffle Cotton Towel", price: 129000, stock: 1, imageUrl: "" },
    });

    await expect(purchaseCart("c1")).resolves.toBe("new-order");
    expect(runTransaction).toHaveBeenCalledTimes(1);
    expect(writes).toEqual([
      ["update", "products/mug", { stock: 3 }],
      ["update", "products/towel", { stock: 0 }],
      [
        "set",
        "orders/new-order",
        {
          customerId: "c1",
          createdAt: "NOW",
          total: 299000,
          items: [
            { productId: "mug", name: "Stoneware Mug", imageUrl: "https://img.example/mug.jpg", price: 85000, quantity: 2 },
            { productId: "towel", name: "Waffle Cotton Towel", imageUrl: "", price: 129000, quantity: 1 },
          ],
        },
      ],
      ["delete", "carts/c1/items/mug"],
      ["delete", "carts/c1/items/towel"],
    ]);
  });

  it("writes nothing when any product no longer has enough stock", async () => {
    const writes = fakeTransaction({
      "carts/c1/items/mug": { quantity: 2 },
      "carts/c1/items/towel": { quantity: 3 },
      "products/mug": { name: "Stoneware Mug", price: 85000, stock: 5 },
      "products/towel": { name: "Waffle Cotton Towel", price: 129000, stock: 1 },
    });
    await expect(purchaseCart("c1")).rejects.toThrow("don't have enough stock");
    expect(writes).toEqual([]);
  });

  it("rejects an empty cart", async () => {
    getDocs.mockResolvedValue({ empty: true, docs: [] });
    await expect(purchaseCart("c1")).rejects.toThrow("Your cart is empty.");
    expect(runTransaction).not.toHaveBeenCalled();
  });
});
