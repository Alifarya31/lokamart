import ProductDetail from "@/components/customer/ProductDetail";

// Product detail (section e). Access control comes from (customer)/layout.js.
// Required in every page of this route group: the page only renders after Firebase Auth confirms
// the role in the browser (see ProtectedShell), so Next cannot validate it for instant navigation.
export const instant = false;

export default function ProductDetailPage() {
  return <ProductDetail />;
}
