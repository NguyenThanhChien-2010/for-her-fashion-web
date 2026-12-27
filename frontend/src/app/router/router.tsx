import { Navigate, createBrowserRouter } from "react-router-dom";
import { AboutPage } from "@/features/about/pages/AboutPage";
import {
  AdminAccountCreatePage,
  AdminAccountDetailPage,
  AdminAccountMembershipHistoryPage,
  AdminAccountsPage,
  AdminBannersPage,
  AdminCareersPage,
  AdminCategoriesPage,
  AdminColorsPage,
  AdminInventoryPage,
  AdminLayout,
  AdminMembershipHistoryPage,
  AdminMembershipPage,
  AdminOrderDetailPage,
  AdminOrdersPage,
  AdminOverviewPage,
  AdminProductDetailPage,
  AdminProductsPage,
  AdminReviewDetailPage,
  AdminReviewsPage,
  AdminSizeCodesPage,
  AdminSizesPage,
  AdminTailoringDetailPage,
  AdminTailoringPage,
  SalesPage,
} from "@/features/admin";
import { AccountPage, ForgotPasswordPage, VerifyEmailPage } from "@/features/auth";
import { CareersPage } from "@/features/careers/pages/CareersPage";
import { CartPage } from "@/features/shopping/cart/pages/CartPage";
import { CheckoutPage } from "@/features/shopping/checkout/pages/CheckoutPage";
import { PaymentResultPage } from "@/features/shopping/checkout/pages/PaymentResultPage";
import { HomePage } from "@/features/home";
import { PrivacyPolicyPage } from "@/features/policies/pages/PrivacyPolicyPage";
import { WarrantyPolicyPage } from "@/features/policies/pages/WarrantyPolicyPage";
import { ExchangePolicyPage } from "@/features/policies/pages/ExchangePolicyPage";
import { InspectionPolicyPage } from "@/features/policies/pages/InspectionPolicyPage";
import { ShippingPolicyPage } from "@/features/policies/pages/ShippingPolicyPage";
import { BenefitsPolicyPage } from "@/features/policies/pages/BenefitsPolicyPage";
import { TermsPolicyPage } from "@/features/policies/pages/TermsPolicyPage";
import { PricingPolicyPage } from "@/features/policies/pages/PricingPolicyPage";
import { UsageTermsPage } from "@/features/policies/pages/UsageTermsPage";
import { ProductDetailPage } from "@/features/shopping/products/pages/ProductDetailPage";
import { RouteLayout } from "./RouteLayout";
import { paymentMenuItems } from "@/features/admin/config/paymentMenu";
import { AdminPaymentsPage } from "@/features/admin/pages/sales/AdminPaymentsPage";
import { AdminVouchersPage } from "@/features/admin/pages/sales/AdminVouchersPage";

const paymentPages = {
  transaction: <AdminPaymentsPage />,
  voucher: <AdminVouchersPage />,
  refund: <SalesPage group="Thanh toán & ưu đãi" title="Yêu cầu hoàn tiền" />,
};

export const router = createBrowserRouter([
  {
    path: "/admin",
    element: <AdminLayout />,
    children: [
      { index: true, element: <AdminOverviewPage /> },
      { path: "reports", lazy: () => import("@/features/admin/pages/operations/BusinessReports") },
      { path: "sales", element: <Navigate to="/admin/orders" replace /> },
      { path: "orders", element: <AdminOrdersPage /> },
      { path: "orders/:orderId", element: <AdminOrderDetailPage /> },
      { path: "tailoring-requests", element: <AdminTailoringPage /> },
      { path: "tailoring-requests/:requestId", element: <AdminTailoringDetailPage /> },
      { path: "returns", element: <SalesPage title="Đổi trả" /> },
      ...paymentMenuItems.map(({ to, icon }) => ({
        path: to,
        element: paymentPages[icon],
      })),
      { path: "products", element: <AdminProductsPage /> },
      { path: "products/new", element: <AdminProductDetailPage /> },
      { path: "products/:productId/edit", element: <AdminProductDetailPage /> },
      { path: "accounts", element: <AdminAccountsPage /> },
      { path: "accounts/new", element: <AdminAccountCreatePage /> },
      { path: "accounts/:accountId/membership-history", element: <AdminAccountMembershipHistoryPage /> },
      { path: "accounts/:accountId", element: <AdminAccountDetailPage /> },
      { path: "reviews", element: <AdminReviewsPage /> },
      { path: "reviews/:reviewId", element: <AdminReviewDetailPage /> },
      { path: "members", element: <AdminMembershipPage /> },
      { path: "members/history", element: <AdminMembershipHistoryPage /> },
      { path: "inventory", element: <AdminInventoryPage /> },
      { path: "categories", element: <AdminCategoriesPage /> },
      { path: "colors", element: <AdminColorsPage /> },
      { path: "sizes", element: <AdminSizesPage /> },
      { path: "sizes/catalog", element: <AdminSizeCodesPage /> },
      { path: "banners", element: <AdminBannersPage /> },
      { path: "careers", element: <AdminCareersPage /> },
      { path: "*", element: <Navigate to="/admin" replace /> },
    ],
  },
  {
    element: <RouteLayout />,
    children: [
      {
        path: "/",
        element: <HomePage />,
      },
      {
        path: "/verify-email",
        element: <VerifyEmailPage />,
      },
      {
        path: "/account",
        element: <AccountPage />,
      },
      {
        path: "/blog/cach-tao-dang-ao-dai",
        lazy: () => import("@/features/blog/pages/PosingGuidePage"),
      },
      {
        path: "/blog/moc-tam",
        lazy: () => import("@/features/blog/pages/MocTamPage"),
      },
      {
        path: "/blog/van-an",
        lazy: () => import("@/features/blog/pages/VanAnPage"),
      },
      {
        path: "/blog/diem-xuan",
        lazy: () => import("@/features/blog/pages/DiemXuanPage"),
      },
      {
        path: "/blog/nang-tho",
        lazy: () => import("@/features/blog/pages/NangThoPage"),
      },
      {
        path: "/blog/van-ha",
        lazy: () => import("@/features/blog/pages/VanHaPage"),
      },
      {
        path: "/about",
        element: <AboutPage />,
      },
      {
        path: "/tailoring",
        lazy: () => import("@/features/tailoring"),
      },
      {
        path: "/careers",
        element: <CareersPage />,
      },
      {
        path: "/wishlist",
        lazy: () => import("@/features/shopping/cart/pages/WishlistPage"),
      },
      {
        path: "/cart",
        element: <CartPage />,
      },
      {
        path: "/checkout",
        element: <CheckoutPage />,
      },
      {
        path: "/payment-result",
        element: <PaymentResultPage />,
      },
      {
        path: "/policies/privacy",
        element: <PrivacyPolicyPage />,
      },
      {
        path: "/policies/warranty",
        element: <WarrantyPolicyPage />,
      },
      {
        path: "/policies/exchange",
        element: <ExchangePolicyPage />,
      },
      {
        path: "/policies/inspection",
        element: <InspectionPolicyPage />,
      },
      {
        path: "/policies/shipping",
        element: <ShippingPolicyPage />,
      },
      {
        path: "/policies/benefits",
        element: <BenefitsPolicyPage />,
      },
      {
        path: "/policies/terms",
        element: <TermsPolicyPage />,
      },
      {
        path: "/policies/pricing",
        element: <PricingPolicyPage />,
      },
      {
        path: "/policies/usage-terms",
        element: <UsageTermsPage />,
      },
      {
        path: "/reset-password",
        lazy: () => import("@/features/auth/pages/ResetPasswordPage"),
      },
      {
        path: "/forgot-password",
        element: <ForgotPasswordPage />,
      },
      {
        path: "/products",
        lazy: () => import("@/features/shopping/products/pages/CollectionPage"),
      },
      {
        path: "/products/:slug",
        element: <ProductDetailPage />,
      },
      {
        path: "*",
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);
