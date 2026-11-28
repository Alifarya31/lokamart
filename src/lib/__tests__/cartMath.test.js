import {
  buildCartLines,
  canIncrease,
  canPurchase,
  cartTotal,
  countCartItems,
  validateAddToCart,
} from "@/lib/cartMath";

const products = {
  mug: { id: "mug", name: "Stoneware Mug", price: 85000, stock: 5 },
  vase: { id: "vase", name: "Ceramic Vase", price: 340000, stock: 1 },
};

describe("cartMath", () => {
  it("builds lines with line totals and flags lines without enough stock", () => {
    const lines = buildCartLines(
      [
        { productId: "mug", quantity: 2 },
        { productId: "vase", quantity: 3 },
        { productId: "gone", quantity: 1 },
      ],
      { ...products, gone: null }
    );

    expect(lines[0]).toMatchObject({ lineTotal: 170000, purchasable: true });
    expect(lines[1]).toMatchObject({ lineTotal: 1020000, purchasable: false });
    expect(lines[2]).toMatchObject({ product: null, lineTotal: 0, purchasable: false });
  });

  it("totals all lines", () => {
    const lines = buildCartLines([{ productId: "mug", quantity: 2 }, { productId: "vase", quantity: 1 }], products);
    expect(cartTotal(lines)).toBe(510000);
  });

  it("allows purchase only when every line is purchasable", () => {
    const ok = buildCartLines([{ productId: "mug", quantity: 5 }], products);
    const blocked = buildCartLines([{ productId: "mug", quantity: 1 }, { productId: "vase", quantity: 2 }], products);
    expect(canPurchase(ok)).toBe(true);
    expect(canPurchase(blocked)).toBe(false);
    expect(canPurchase([])).toBe(false);
  });

  it("allows increasing only while the quantity is below the stock", () => {
    const [below, atStock] = buildCartLines(
      [{ productId: "mug", quantity: 4 }, { productId: "vase", quantity: 1 }],
      products
    );
    expect(canIncrease(below)).toBe(true);
    expect(canIncrease(atStock)).toBe(false);
  });

  it("counts units in the cart", () => {
    expect(countCartItems([{ quantity: 2 }, { quantity: 3 }])).toBe(5);
  });

  describe("validateAddToCart", () => {
    it("rejects zero, empty and fractional quantities", () => {
      expect(validateAddToCart({ quantity: "0", stock: 5 })).toBe("Quantity cannot be zero");
      expect(validateAddToCart({ quantity: "", stock: 5 })).toBe("Quantity cannot be zero");
      expect(validateAddToCart({ quantity: "1.5", stock: 5 })).toBe("Quantity cannot be zero");
    });

    it("rejects more than the stock, counting what is already in the cart", () => {
      expect(validateAddToCart({ quantity: 6, stock: 5 })).toBe("Not enough stock. Only 5 available.");
      expect(validateAddToCart({ quantity: 3, stock: 5, inCart: 3 })).toMatch(/already have 3 in your cart, so you can add 2 more/);
    });

    it("accepts a quantity within the stock", () => {
      expect(validateAddToCart({ quantity: 2, stock: 5, inCart: 3 })).toBe("");
    });
  });
});
