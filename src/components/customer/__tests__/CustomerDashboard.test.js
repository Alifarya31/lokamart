import { render, screen, within } from "@testing-library/react";
import CustomerDashboard from "@/components/customer/CustomerDashboard";
import { getAllProducts } from "@/lib/products";

jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { uid: "c1", email: "rina@lokamart.id" } }) }));
jest.mock("@/lib/products", () => {
  const actual = jest.requireActual("@/lib/products");
  return { pickRandom: actual.pickRandom, getAllProducts: jest.fn() };
});
jest.mock("@/lib/firebase", () => ({ db: {} }));
jest.mock("firebase/firestore", () => ({}));

const products = Array.from({ length: 14 }, (_, i) => ({
  id: `p${i + 1}`,
  name: `Product ${i + 1}`,
  price: 50000 + i * 1000,
  stock: 5,
  imageUrl: i === 0 ? "" : `https://img.example/${i + 1}.jpg`,
}));

beforeEach(() => getAllProducts.mockResolvedValue(products));

describe("Customer dashboard", () => {
  it("AC: shows 10 random recommended products", async () => {
    render(<CustomerDashboard />);
    const list = await screen.findByRole("list", { name: "Recommended products" });
    const cards = within(list).getAllByRole("link");
    expect(cards).toHaveLength(10);
    const names = cards.map((card) => within(card).getByRole("heading").textContent);
    expect(new Set(names).size).toBe(10);
  });

  it("AC: each product shows its name, image and price", async () => {
    render(<CustomerDashboard />);
    const list = await screen.findByRole("list", { name: "Product list" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(14);
    const card = within(list).getByRole("link", { name: /Product 2\b/ });
    expect(within(card).getByRole("heading", { name: "Product 2" })).toBeInTheDocument();
    expect(within(card).getByRole("img", { name: "Product 2" })).toHaveAttribute("src", "https://img.example/2.jpg");
    expect(within(card).getByText(/51\.000/)).toBeInTheDocument();
  });

  it("AC: each product links to its detail page", async () => {
    render(<CustomerDashboard />);
    const list = await screen.findByRole("list", { name: "Product list" });
    expect(within(list).getByRole("link", { name: /Product 3\b/ })).toHaveAttribute("href", "/products/p3");
  });

  it("shows an empty state when there are no products", async () => {
    getAllProducts.mockResolvedValue([]);
    render(<CustomerDashboard />);
    expect(await screen.findByText("No products yet")).toBeInTheDocument();
  });

  it("shows an error when products cannot be loaded", async () => {
    getAllProducts.mockRejectedValue(new Error("offline"));
    render(<CustomerDashboard />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Products could not be loaded");
  });
});
