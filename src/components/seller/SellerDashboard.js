"use client";

import { useEffect, useMemo, useState } from "react";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import AddProductModal from "@/components/seller/AddProductModal";
import BulkBar from "@/components/seller/BulkBar";
import DeleteConfirmModal from "@/components/seller/DeleteConfirmModal";
import Pagination from "@/components/seller/Pagination";
import ProductFilters from "@/components/seller/ProductFilters";
import ProductTable from "@/components/seller/ProductTable";
import SellerSidebar from "@/components/seller/SellerSidebar";
import StatCards from "@/components/seller/StatCards";
import { useAuth } from "@/contexts/AuthContext";
import { compressImage } from "@/lib/image";
import { addProduct, deleteProducts, subscribeSellerProducts } from "@/lib/products";

export const PAGE_SIZE = 10;

// Seller dashboard (section c): add, view (search, category filter, pagination) and delete products.
// Products come from a live Firestore listener limited to this seller, so every change shows up
// without reloading the page.
export default function SellerDashboard() {
  const { user, logout } = useAuth();
  const sellerId = user.uid;

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [pendingDeleteIds, setPendingDeleteIds] = useState([]);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(
    () =>
      subscribeSellerProducts(
        sellerId,
        (list) => {
          setProducts(list);
          setLoading(false);
          setLoadError("");
        },
        () => {
          setLoading(false);
          setLoadError("Your products could not be loaded. Check your connection and refresh the page.");
        }
      ),
    [sellerId]
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter(
      (product) =>
        (!query || product.name.toLowerCase().includes(query)) && (!category || product.category === category)
    );
  }, [products, search, category]);

  // Clamped instead of stored: deleting the last rows of the last page moves back a page automatically.
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageProducts = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const pendingDeleteProducts = products.filter((product) => pendingDeleteIds.includes(product.id));

  // Changing the search or filter starts at page 1 and clears the selection, so hidden rows are never deleted.
  const changeFilters = (update) => {
    update();
    setPage(1);
    setSelectedIds(new Set());
  };

  const toggleOne = (id) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const togglePage = (select) => {
    const next = new Set(selectedIds);
    pageProducts.forEach((product) => (select ? next.add(product.id) : next.delete(product.id)));
    setSelectedIds(next);
  };

  const saveProduct = async ({ imageFile, imageUrl: _previewUrl, ...fields }) => {
    setSaving(true);
    setSaveError("");
    try {
      // No image → imageUrl "" → the default product image is shown everywhere.
      const imageUrl = imageFile ? await compressImage(imageFile) : "";
      await addProduct(sellerId, { ...fields, imageUrl });
      setAddOpen(false);
      setSearch("");
      setCategory("");
      setPage(1);
      setNotice(`"${fields.name}" was added to your store.`);
      return true;
    } catch (error) {
      // Firestore errors have a code and a technical message; image errors carry a readable one.
      setSaveError(error.code || !error.message ? "The product could not be saved. Try again." : error.message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    const ids = pendingDeleteIds;
    setDeleting(true);
    try {
      await deleteProducts(ids);
      setSelectedIds(new Set([...selectedIds].filter((id) => !ids.includes(id))));
      setNotice(ids.length === 1 ? "1 product was deleted." : `${ids.length} products were deleted.`);
      setPendingDeleteIds([]);
    } catch {
      setNotice("");
      setLoadError("The products could not be deleted. Try again.");
      setPendingDeleteIds([]);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex-1 bg-surface">
      <SellerSidebar email={user.email} onLogout={logout} />

      <main className="lg:pl-64">
        <div className="mx-auto flex max-w-content flex-col gap-6 px-4 pb-12 pt-8 md:px-8">
          <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted">Catalog management</p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-bold tracking-tight text-ink">My Products</h1>
                <span className="rounded-full bg-line px-2.5 py-1 text-xs font-semibold text-ink">
                  {products.length} total {products.length === 1 ? "product" : "products"}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">Manage your inventory, stock levels and listings.</p>
            </div>
            <Button
              onClick={() => {
                setSaveError("");
                setAddOpen(true);
              }}
              className="self-start lg:self-auto"
            >
              <Icon name="add" />
              Add Product
            </Button>
          </header>

          {notice && (
            <div role="status" className="flex items-center justify-between gap-4 rounded-xl bg-primary/10 px-4 py-3 text-sm font-medium text-primary">
              <span className="flex items-center gap-2">
                <Icon name="check_circle" />
                {notice}
              </span>
              <button type="button" aria-label="Dismiss message" onClick={() => setNotice("")} className="rounded-lg p-1 hover:bg-primary/10">
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
          )}
          {loadError && (
            <p role="alert" className="flex items-center gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
              <Icon name="error" />
              {loadError}
            </p>
          )}

          <StatCards products={products} />

          <ProductFilters
            search={search}
            onSearchChange={(value) => changeFilters(() => setSearch(value))}
            category={category}
            onCategoryChange={(value) => changeFilters(() => setCategory(value))}
          />

          <BulkBar
            count={selectedIds.size}
            onDeselectAll={() => setSelectedIds(new Set())}
            onDelete={() => setPendingDeleteIds([...selectedIds])}
          />

          <section aria-label="Products" aria-busy={loading} className="overflow-hidden rounded-xl bg-white shadow-card">
            {loading ? (
              <p className="px-6 py-12 text-center text-sm text-muted">Loading your products…</p>
            ) : products.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon name="inventory_2" className="h-6 w-6" />
                </span>
                <p className="text-base font-semibold text-ink">No products yet</p>
                <p className="max-w-sm text-sm text-muted">Add your first product so customers can find it on LokaMart.</p>
                <Button onClick={() => setAddOpen(true)}>
                  <Icon name="add" />
                  Add Product
                </Button>
              </div>
            ) : (
              <>
                <ProductTable
                  products={pageProducts}
                  selectedIds={selectedIds}
                  onToggle={toggleOne}
                  onTogglePage={togglePage}
                  onDelete={setPendingDeleteIds}
                />
                <Pagination page={currentPage} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
              </>
            )}
          </section>
        </div>
      </main>

      <AddProductModal
        open={addOpen}
        saving={saving}
        error={saveError}
        onClose={() => setAddOpen(false)}
        onSave={saveProduct}
      />
      <DeleteConfirmModal
        open={pendingDeleteIds.length > 0}
        products={pendingDeleteProducts}
        busy={deleting}
        onCancel={() => setPendingDeleteIds([])}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
