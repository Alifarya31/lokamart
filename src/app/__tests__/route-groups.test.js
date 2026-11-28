import { fireEvent, render, screen } from "@testing-library/react";
import { useAuth } from "@/contexts/AuthContext";
import CustomerLayout from "@/app/(customer)/layout";
import SellerLayout from "@/app/(seller)/layout";
import AuthGroupLayout from "@/app/(auth)/layout";

const mockReplace = jest.fn();
const mockLogout = jest.fn();

jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
// The customer Header shows a live cart badge; give it 2 + 1 units.
jest.mock("@/lib/cart", () => ({
  subscribeCart: jest.fn((uid, onChange) => {
    onChange([
      { productId: "p1", quantity: 2 },
      { productId: "p2", quantity: 1 },
    ]);
    return () => {};
  }),
}));

const signedIn = (role) => ({ user: { uid: "u1" }, role, loading: false, logout: mockLogout });
const guest = { user: null, role: null, loading: false, logout: mockLogout };

const Page = () => <h1>Protected page</h1>;

beforeEach(() => jest.clearAllMocks());

// Wiring of each route group's layout to the access control table in CLAUDE.md.
describe("Route groups", () => {
  it("(customer): shows the page with the customer header and a live cart badge", () => {
    useAuth.mockReturnValue(signedIn("customer"));
    render(<CustomerLayout><Page /></CustomerLayout>);

    expect(screen.getByRole("heading", { name: "Protected page" })).toBeInTheDocument();
    expect(screen.getByLabelText("3 items in cart")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    expect(mockLogout).toHaveBeenCalled();
  });

  it("(customer): sends guests to /login and sellers to /seller", () => {
    useAuth.mockReturnValue(guest);
    const { unmount } = render(<CustomerLayout><Page /></CustomerLayout>);
    expect(mockReplace).toHaveBeenLastCalledWith("/login");
    unmount();

    useAuth.mockReturnValue(signedIn("seller"));
    render(<CustomerLayout><Page /></CustomerLayout>);
    expect(mockReplace).toHaveBeenLastCalledWith("/seller");
    expect(screen.queryByRole("heading", { name: "Protected page" })).not.toBeInTheDocument();
  });

  it("(seller): shows the page without the customer header (the seller dashboard has its own sidebar)", () => {
    useAuth.mockReturnValue(signedIn("seller"));
    render(<SellerLayout><Page /></SellerLayout>);

    expect(screen.getByRole("heading", { name: "Protected page" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Cart/ })).not.toBeInTheDocument();
  });

  it("(seller): sends guests to /login and customers to /dashboard", () => {
    useAuth.mockReturnValue(guest);
    const { unmount } = render(<SellerLayout><Page /></SellerLayout>);
    expect(mockReplace).toHaveBeenLastCalledWith("/login");
    unmount();

    useAuth.mockReturnValue(signedIn("customer"));
    render(<SellerLayout><Page /></SellerLayout>);
    expect(mockReplace).toHaveBeenLastCalledWith("/dashboard");
  });

  it("(auth): sends logged-in users away from /login and /register", () => {
    useAuth.mockReturnValue(signedIn("seller"));
    render(<AuthGroupLayout><p>Login form</p></AuthGroupLayout>);
    expect(mockReplace).toHaveBeenCalledWith("/seller");
    expect(screen.queryByText("Login form")).not.toBeInTheDocument();
  });
});
