import { render, screen, within } from "@testing-library/react";
import OrderHistory from "@/components/customer/OrderHistory";
import { DEFAULT_PRODUCT_IMAGE } from "@/constants/images";
import { subscribeOrders } from "@/lib/orders";

jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { uid: "c1" } }) }));
jest.mock("@/lib/orders", () => {
  const actual = jest.requireActual("@/lib/orders");
  return { ...actual, subscribeOrders: jest.fn() };
});
jest.mock("@/lib/firebase", () => ({ db: {} }));
jest.mock("firebase/firestore", () => ({}));

const orders = [
  {
    id: "ORDER-B",
    createdAt: new Date("2026-11-20T09:30:00"),
    total: 299000,
    items: [
      { productId: "mug", name: "Stoneware Mug", imageUrl: "https://img.example/mug.jpg", price: 85000, quantity: 2 },
      { productId: "towel", name: "Waffle Cotton Towel", imageUrl: "", price: 129000, quantity: 1 },
    ],
  },
  {
    id: "ORDER-A",
    createdAt: new Date("2026-11-02T14:00:00"),
    total: 340000,
    items: [{ productId: "vase", name: "Ceramic Vase", imageUrl: "", price: 340000, quantity: 1 }],
  },
];

const renderHistory = (list = orders) => {
  subscribeOrders.mockImplementation((uid, onChange) => {
    onChange(list);
    return () => {};
  });
  render(<OrderHistory />);
};

describe("Order history", () => {
  it("only loads the customer's own orders", () => {
    renderHistory();
    expect(subscribeOrders).toHaveBeenCalledWith("c1", expect.any(Function), expect.any(Function));
  });

  it("AC: groups the history by order ID", () => {
    renderHistory();
    expect(screen.getByRole("article", { name: "Order ORDER-B" })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Order ORDER-A" })).toBeInTheDocument();
  });

  it("AC: shows the order date", () => {
    renderHistory();
    const order = screen.getByRole("article", { name: "Order ORDER-B" });
    expect(within(order).getByText("20 Nov 2026, 09:30")).toBeInTheDocument();
  });

  it("AC: shows each product's image, name, quantity and line total", () => {
    renderHistory();
    const order = screen.getByRole("article", { name: "Order ORDER-B" });
    const [mug, towel] = within(order).getAllByRole("listitem");
    expect(within(mug).getByRole("img", { name: "Stoneware Mug" })).toHaveAttribute("src", "https://img.example/mug.jpg");
    expect(within(mug).getByText("Stoneware Mug")).toBeInTheDocument();
    expect(mug).toHaveTextContent("Qty 2");
    expect(mug).toHaveTextContent(/170\.000/);
    expect(within(towel).getByRole("img", { name: "Waffle Cotton Towel" })).toHaveAttribute("src", DEFAULT_PRODUCT_IMAGE);
  });

  it("AC: shows the total price of each order", () => {
    renderHistory();
    const order = screen.getByRole("article", { name: "Order ORDER-A" });
    expect(within(order).getByText("Order total").parentElement).toHaveTextContent(/340\.000/);
  });

  it("shows an empty state", () => {
    renderHistory([]);
    expect(screen.getByText("No orders yet")).toBeInTheDocument();
  });
});
