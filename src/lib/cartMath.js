// Pure cart calculations, shared by the cart page, add to cart and the purchase transaction.

// A line is purchasable when its product still exists and has at least the requested quantity in stock.
export const isLinePurchasable = (product, quantity) => Boolean(product) && product.stock >= quantity && quantity > 0;

// items: [{ productId, quantity }]; productsById: { [id]: product | null } (null = product was deleted).
export const buildCartLines = (items, productsById) =>
  items.map(({ productId, quantity }) => {
    const product = productsById[productId] ?? null;
    return {
      productId,
      quantity,
      product,
      lineTotal: product ? product.price * quantity : 0,
      purchasable: isLinePurchasable(product, quantity),
    };
  });

export const cartTotal = (lines) => lines.reduce((total, line) => total + line.lineTotal, 0);

// Section f "Purchase": every product in the cart must be eligible.
export const canPurchase = (lines) => lines.length > 0 && lines.every((line) => line.purchasable);

// Section f "Allow increasing the product quantity if enough stock is available".
export const canIncrease = (line) => Boolean(line.product) && line.quantity < line.product.stock;

export const countCartItems = (items) => items.reduce((total, item) => total + item.quantity, 0);

// Section e "Add to cart": quantity must be a whole number above 0, and the cart total for this product
// (already in cart + new) cannot exceed the stock. Returns an error message, or "" when valid.
export const validateAddToCart = ({ quantity, stock, inCart = 0 }) => {
  const amount = Number(quantity);
  if (!Number.isInteger(amount) || amount <= 0) return "Quantity cannot be zero";
  if (amount + inCart > stock) {
    const available = Math.max(stock - inCart, 0);
    if (inCart > 0) return `Not enough stock. You already have ${inCart} in your cart, so you can add ${available} more.`;
    return `Not enough stock. Only ${stock} available.`;
  }
  return "";
};
