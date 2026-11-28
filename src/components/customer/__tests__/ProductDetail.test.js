import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ProductDetail from "@/components/customer/ProductDetail";
import { DEFAULT_PRODUCT_IMAGE } from "@/constants/images";
import { addToCart } from "@/lib/cart";
import { getProduct } from "@/lib/products";

let mockCartItems = [];

jest.mock("next/navigation", () => ({ useParams: () => ({ id: "lamp" }) }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { uid: "c1" } }) }));
jest.mock("@/hooks/useCart", () => () => ({ items: mockCartItems, loading: false, error: "" }));
jest.mock("@/lib/cart", () => ({ addToCart: jest.fn() }));
jest.mock("@/lib/products", () => ({ getProduct: jest.fn() }));

const lamp = {
  id: "lamp",
  name: "Cast Brass Sculptural Lamp",
  price: 1250000,
  stock: 8,
  category: "Home & Living",
  description: "Solid brass with a linen shade.",
  imageUrl: "https://img.example/lamp.jpg",
};

const renderDetail = async (product = lamp) => {
  getProduct.mockResolvedValue(product);
  render(<ProductDetail />);
  await screen.findByRole("heading", { level: 1 });
};

const quantityInput = () => screen.getByRole("spinbutton", { name: "Quantity" });
const addButton = () => screen.getByRole("button", { name: "Add to cart" });

beforeEach(() => {
  jest.clearAllMocks();
  mockCartItems = [];
  addToCart.mockResolvedValue();
});

describe("Product detail: info", () => {
  it("AC: shows the product image, name, price, current stock and description", async () => {
    await renderDetail();
    expect(screen.getByRole("img", { name: lamp.name })).toHaveAttribute("src", lamp.imageUrl);
    expect(screen.getByRole("heading", { level: 1, name: lamp.name })).toBeInTheDocument();
    expect(screen.getByText(/1\.250\.000/)).toBeInTheDocument();
    expect(screen.getByText("Stock:").parentElement).toHaveTextContent("Stock: 8");
    expect(screen.getByText(lamp.description)).toBeInTheDocument();
  });

  it("shows the default image when the product has none", async () => {
    await renderDetail({ ...lamp, imageUrl: "" });
    expect(screen.getByRole("img", { name: lamp.name })).toHaveAttribute("src", DEFAULT_PRODUCT_IMAGE);
  });

  it("AC: links back to the dashboard", async () => {
    await renderDetail();
    expect(screen.getByRole("link", { name: "Back to dashboard" })).toHaveAttribute("href", "/dashboard");
  });

  it("shows a not-found message for a removed product", async () => {
    await renderDetail(null);
    expect(screen.getByRole("heading", { name: "Product not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to dashboard" })).toBeInTheDocument();
  });
});

describe("Product detail: add to cart", () => {
  it("AC: the customer enters the quantity to add", async () => {
    await renderDetail();
    fireEvent.change(quantityInput(), { target: { value: "3" } });
    fireEvent.click(addButton());
    await waitFor(() => expect(addToCart).toHaveBeenCalledWith("c1", "lamp", 3));
    expect(await screen.findByText(/3 × Cast Brass Sculptural Lamp added to your cart/)).toBeInTheDocument();
  });

  it("AC: the quantity cannot be zero", async () => {
    await renderDetail();
    fireEvent.change(quantityInput(), { target: { value: "0" } });
    fireEvent.click(addButton());
    expect(screen.getByRole("alert")).toHaveTextContent("Quantity cannot be zero");
    expect(addToCart).not.toHaveBeenCalled();
  });

  it("AC: adds only when enough stock is available", async () => {
    await renderDetail();
    fireEvent.change(quantityInput(), { target: { value: "9" } });
    fireEvent.click(addButton());
    expect(screen.getByRole("alert")).toHaveTextContent("Not enough stock. Only 8 available.");
    expect(addToCart).not.toHaveBeenCalled();
  });

  it("AC: counts what is already in the cart against the stock", async () => {
    mockCartItems = [{ productId: "lamp", quantity: 6 }];
    await renderDetail();
    fireEvent.change(quantityInput(), { target: { value: "3" } });
    fireEvent.click(addButton());
    expect(screen.getByRole("alert")).toHaveTextContent("you can add 2 more");
    expect(addToCart).not.toHaveBeenCalled();
  });

  it("disables adding when the product is out of stock", async () => {
    await renderDetail({ ...lamp, stock: 0 });
    expect(screen.getByRole("button", { name: "Out of stock" })).toBeDisabled();
  });

  it("shows the transaction's error when the stock changed in the meantime", async () => {
    addToCart.mockRejectedValue(new Error("Not enough stock. Only 1 available."));
    await renderDetail();
    fireEvent.click(addButton());
    expect(await screen.findByRole("alert")).toHaveTextContent("Not enough stock. Only 1 available.");
  });
});
