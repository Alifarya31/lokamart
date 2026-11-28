import SellerDashboard from "@/components/seller/SellerDashboard";

// Seller dashboard (section c). Access control comes from (seller)/layout.js.
// Required in every page of this route group: the page only renders after Firebase Auth confirms
// the role in the browser (see ProtectedShell), so Next cannot validate it for instant navigation.
export const instant = false;

export default function SellerDashboardPage() {
  return <SellerDashboard />;
}
