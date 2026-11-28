import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import CartView from "@/components/customer/CartView";
import { purchaseCart, removeFromCart, setCartQuantity } from "@/lib/cart";
import { getProduct } from "@/lib/products";

const mockPush = jest.fn();
let mockCartItems = [];

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { uid: "c1" } }) }));
jest.mock("@/hooks/useCart", () => () => ({ items: mockCartItems, loading: false, error: "" }));
jest.mock("@/lib/cart", () => ({ purchaseCart: jest.fn(), removeFromCart: jest.fn(), setCartQuantity: jest.fn() }));
jest.mock("@/lib/products", () => ({ getProduct: jest.fn() }));

const catalogue = {
  mug: { id: "mug", name: "Stoneware Mug", price: 85000, stock: 5, imageUrl: "https://img.example/mug.jpg" },
  towel: { id: "towel", name: "Waffle Cotton Towel", price: 129000, stock: 2, imageUrl: "" },
};

const renderCart = async (items, products = catalogue) => {
  mockCartItems = items;
  getProduct.mockImplementation((id) => Promise.resolve(products[id] ?? null));
  render(<CartView />);
  return screen.findByRole("list", { name: "Cart items" });
};

const lineFor = (list, name) => within(list).getByText(name).closest("li");

beforeEach(() => {
  jest.clearAllMocks();
  setCartQuantity.mockResolvedValue();
  removeFromCart.mockResolvedValue();
  purchaseCart.mockResolvedValue("order-1");
});

describe("Cart: view", () => {
  it("AC: lists each product with its image, name, quantity and line total, plus the cart total", async () => {
    const list = await renderCart([
      { productId: "mug", quantity: 2 },
      { productId: "towel", quantity: 1 },
    ]);
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);

    const mug = lineFor(list, "Stoneware Mug");
    expect(within(mug).getByRole("img", { name: "Stoneware Mug" })).toHaveAttribute("src", catalogue.mug.imageUrl);
    expect(within(mug).getByRole("spinbutton", { name: "Quantity of Stoneware Mug" })).toHaveValue(2);
    expect(within(mug).getByLabelText(/Line total Rp\s?170\.000/)).toBeInTheDocument();

    expect(screen.getByTestId("cart-total")).toHaveTextContent(/299\.000/);
  });

  it("AC: highlights products that cannot be purchased because of insufficient stock", async () => {
    const list = await renderCart([
      { productId: "mug", quantity: 1 },
      { productId: "towel", quantity: 3 },
    ]);
    const towel = lineFor(list, "Waffle Cotton Towel");
    expect(towel).toHaveAttribute("data-insufficient", "true");
    expect(towel).toHaveTextContent("Insufficient stock: only 2 left");
    expect(lineFor(list, "Stoneware Mug")).not.toHaveAttribute("data-insufficient");
  });

  it("highlights products the seller deleted", async () => {
    const list = await renderCart([{ productId: "gone", quantity: 1 }]);
    expect(within(list).getByRole("listitem")).toHaveTextContent("no longer available");
  });

  it("shows an empty state", async () => {
    mockCartItems = [];
    render(<CartView />);
    expect(screen.getByText("Your cart is empty")).toBeInTheDocument();
  });
});

describe("Cart: remove and update quantity", () => {
  it("AC: removes a product from the cart", async () => {
    await renderCart([{ productId: "mug", quantity: 2 }]);
    fireEvent.click(screen.getByRole("button", { name: "Remove Stoneware Mug from cart" }));
    await waitFor(() => expect(removeFromCart).toHaveBeenCalledWith("c1", "mug"));
  });

  it("AC: increases the quantity while stock is available", async () => {
    await renderCart([{ productId: "mug", quantity: 2 }]);
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity of stoneware mug" }));
    await waitFor(() => expect(setCartQuantity).toHaveBeenCalledWith("c1", "mug", 3));
  });

  it("AC: cannot increase beyond the stock", async () => {
    await renderCart([{ productId: "towel", quantity: 2 }]);
    expect(screen.getByRole("button", { name: "Increase quantity of waffle cotton towel" })).toBeDisabled();
  });

  it("AC: decreases the quantity", async () => {
    await renderCart([{ productId: "mug", quantity: 2 }]);
    fireEvent.click(screen.getByRole("button", { name: "Decrease quantity of stoneware mug" }));
    await waitFor(() => expect(setCartQuantity).toHaveBeenCalledWith("c1", "mug", 1));
  });

  it("AC: decreasing to zero removes the product (quantity 0 is sent, which deletes the cart item)", async () => {
    await renderCart([{ productId: "mug", quantity: 1 }]);
    fireEvent.click(screen.getByRole("button", { name: "Decrease quantity of stoneware mug" }));
    await waitFor(() => expect(setCartQuantity).toHaveBeenCalledWith("c1", "mug", 0));
  });
});

describe("Cart: purchase", () => {
  it("AC: purchase is blocked while any product is not eligible", async () => {
    await renderCart([
      { productId: "mug", quantity: 1 },
      { productId: "towel", quantity: 3 },
    ]);
    expect(screen.getByRole("button", { name: "Purchase" })).toBeDisabled();
    expect(screen.getByText("Fix the highlighted item to continue.")).toBeInTheDocument();
  });

  it("AC: purchases when every product is eligible, then opens the order history", async () => {
    await renderCart([{ productId: "mug", quantity: 2 }]);
    fireEvent.click(screen.getByRole("button", { name: "Purchase" }));
    await waitFor(() => expect(purchaseCart).toHaveBeenCalledWith("c1"));
    expect(mockPush).toHaveBeenCalledWith("/orders?placed=1");
  });

  it("shows the error and reloads stock when the purchase fails", async () => {
    purchaseCart.mockRejectedValue(new Error("Some products in your cart don't have enough stock."));
    await renderCart([{ productId: "mug", quantity: 2 }]);
    const callsBefore = getProduct.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Purchase" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("don't have enough stock");
    await waitFor(() => expect(getProduct.mock.calls.length).toBeGreaterThan(callsBefore));
    expect(mockPush).not.toHaveBeenCalled();
  });
});
