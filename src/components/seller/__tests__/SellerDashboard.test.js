import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import SellerDashboard from "@/components/seller/SellerDashboard";
import { DEFAULT_PRODUCT_IMAGE } from "@/constants/images";
import { compressImage } from "@/lib/image";
import { addProduct, deleteProducts, subscribeSellerProducts } from "@/lib/products";

jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { uid: "seller-1", email: "shop@lokamart.id" }, logout: jest.fn() }),
}));
jest.mock("@/lib/image", () => ({ compressImage: jest.fn() }));
jest.mock("@/lib/products", () => ({
  subscribeSellerProducts: jest.fn(),
  addProduct: jest.fn(),
  deleteProducts: jest.fn(),
}));

const makeProducts = (count) =>
  Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    sellerId: "seller-1",
    name: `Product number ${i + 1}`,
    category: i % 2 === 0 ? "Tableware" : "Textiles",
    price: 100000 + i,
    stock: 20,
    description: "A product",
    imageUrl: "",
  }));

// The fake listener: lets tests push new Firestore snapshots like a real onSnapshot would.
let emit;

const renderDashboard = (products = makeProducts(3)) => {
  subscribeSellerProducts.mockImplementation((sellerId, onChange) => {
    emit = onChange;
    onChange(products);
    return () => {};
  });
  render(<SellerDashboard />);
};

const openAddForm = () => fireEvent.click(screen.getAllByRole("button", { name: "Add Product" })[0]);

const fillForm = ({ name = "Matte Stoneware Dripper", category = "Tableware", price = "185000", stock = "12", description = "Hand thrown" } = {}) => {
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Product name"), { target: { value: name } });
  fireEvent.change(within(dialog).getByLabelText("Category"), { target: { value: category } });
  fireEvent.change(within(dialog).getByLabelText("Price (Rp)"), { target: { value: price } });
  fireEvent.change(within(dialog).getByLabelText("Units in stock"), { target: { value: stock } });
  fireEvent.change(within(dialog).getByLabelText("Product description"), { target: { value: description } });
};

const save = () => fireEvent.click(screen.getByRole("button", { name: "Save product" }));

const productRows = () => within(screen.getByRole("table")).getAllByRole("row").slice(1);

beforeEach(() => {
  jest.clearAllMocks();
  addProduct.mockResolvedValue({ id: "new" });
  deleteProducts.mockResolvedValue();
});

describe("Seller dashboard: add new product", () => {
  it.each([
    ["product name must be more than 5 characters", { name: "Mugs" }, "Product name", "Product name must be more than 5 characters"],
    ["stock must be greater than 0", { stock: "0" }, "Units in stock", "Stock must be a whole number greater than 0"],
    ["price must be greater than 0", { price: "0" }, "Price (Rp)", "Price must be greater than 0"],
    ["a category must be selected", { category: "" }, "Category", "Select a category"],
    ["a description must be entered", { description: "  " }, "Product description", "Enter a product description"],
  ])("AC: %s", (_, override, field, message) => {
    renderDashboard();
    openAddForm();
    fillForm(override);
    save();
    expect(within(screen.getByRole("dialog")).getByLabelText(field)).toHaveAccessibleDescription(message);
    expect(addProduct).not.toHaveBeenCalled();
  });

  it("AC: without an uploaded image, saves an empty imageUrl and shows the default image once added", async () => {
    renderDashboard([]);
    openAddForm();
    fillForm();
    save();

    await waitFor(() =>
      expect(addProduct).toHaveBeenCalledWith("seller-1", {
        name: "Matte Stoneware Dripper",
        category: "Tableware",
        price: 185000,
        stock: 12,
        description: "Hand thrown",
        imageUrl: "",
      })
    );
    expect(compressImage).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // Firestore's listener reports the new product: the table shows it with the default image.
    act(() => emit([{ id: "new", sellerId: "seller-1", name: "Matte Stoneware Dripper", category: "Tableware", price: 185000, stock: 12, description: "Hand thrown", imageUrl: "" }]));
    const [row] = productRows();
    expect(within(row).getByText("Matte Stoneware Dripper")).toBeInTheDocument();
    expect(row.querySelector("img")).toHaveAttribute("src", DEFAULT_PRODUCT_IMAGE);
  });

  it("compresses an uploaded image and saves it with the product", async () => {
    compressImage.mockResolvedValue("data:image/jpeg;base64,abc");
    global.URL.createObjectURL = jest.fn(() => "blob:preview");
    global.URL.revokeObjectURL = jest.fn();
    renderDashboard([]);
    openAddForm();
    const file = new File(["img"], "lamp.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText(/Upload product image/), { target: { files: [file] } });
    fillForm();
    save();

    await waitFor(() => expect(addProduct).toHaveBeenCalledWith("seller-1", expect.objectContaining({ imageUrl: "data:image/jpeg;base64,abc" })));
    expect(compressImage).toHaveBeenCalledWith(file);
  });

  it("keeps the form filled and shows an error when saving fails", async () => {
    addProduct.mockRejectedValue(Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" }));
    renderDashboard([]);
    openAddForm();
    fillForm();
    save();

    expect(await screen.findByText("The product could not be saved. Try again.")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByLabelText("Product name")).toHaveValue("Matte Stoneware Dripper");
  });
});

describe("Seller dashboard: view products", () => {
  it("AC: only loads this seller's own products", () => {
    renderDashboard();
    expect(subscribeSellerProducts).toHaveBeenCalledWith("seller-1", expect.any(Function), expect.any(Function));
  });

  it("AC: filters products by category", () => {
    renderDashboard(makeProducts(4));
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "Textiles" } });
    const rows = productRows();
    expect(rows).toHaveLength(2);
    rows.forEach((row) => expect(within(row).getByText("Textiles")).toBeInTheDocument());
  });

  it("AC: searches products by name", () => {
    renderDashboard(makeProducts(12));
    fireEvent.change(screen.getByLabelText("Search by product name"), { target: { value: "number 11" } });
    const rows = productRows();
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText("Product number 11")).toBeInTheDocument();
  });

  it("AC: paginates the product list, 10 per page", () => {
    renderDashboard(makeProducts(23));
    expect(productRows()).toHaveLength(10);
    fireEvent.click(screen.getByRole("button", { name: "Page 3" }));
    expect(productRows()).toHaveLength(3);
    expect(screen.getByText("Product number 21")).toBeInTheDocument();
  });

  it("shows an empty state when the seller has no products", () => {
    renderDashboard([]);
    expect(screen.getByText("No products yet")).toBeInTheDocument();
  });
});

describe("Seller dashboard: delete products", () => {
  it("AC: deletes several selected products at once, after confirming in a modal", async () => {
    renderDashboard(makeProducts(3));
    fireEvent.click(screen.getByLabelText("Select Product number 1"));
    fireEvent.click(screen.getByLabelText("Select Product number 2"));
    fireEvent.click(within(screen.getByRole("region", { name: "Bulk actions" })).getByRole("button", { name: "Delete (2)" }));

    const dialog = screen.getByRole("dialog", { name: "Delete 2 products?" });
    expect(deleteProducts).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete 2 products" }));

    await waitFor(() => expect(deleteProducts).toHaveBeenCalledWith(["p1", "p2"]));
  });

  it("AC: cancelling the confirmation modal deletes nothing", () => {
    renderDashboard(makeProducts(2));
    fireEvent.click(screen.getByRole("button", { name: "Delete Product number 1" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(deleteProducts).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("AC: the list updates without reloading the page after deleting", async () => {
    const products = makeProducts(3);
    renderDashboard(products);
    fireEvent.click(screen.getByRole("button", { name: "Delete Product number 2" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete 1 product" }));
    await waitFor(() => expect(deleteProducts).toHaveBeenCalledWith(["p2"]));

    // The live listener delivers the new list; the table re-renders in place.
    act(() => emit(products.filter((product) => product.id !== "p2")));
    expect(productRows()).toHaveLength(2);
    expect(screen.queryByText("Product number 2")).not.toBeInTheDocument();
    expect(await screen.findByText("1 product was deleted.")).toBeInTheDocument();
  });
});
