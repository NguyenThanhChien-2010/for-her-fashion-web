import { Link } from "react-router-dom";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { ProductCard } from "@/features/home/components/ProductCard";
import { sectionLabels } from "@/features/customer-account/config/sectionLabels";
import { CustomerAccountPage } from "@/features/customer-account/pages/CustomerAccountPage";
import { useWishlist } from "../hooks/useWishlist";
import { shopError } from "../api/customer.api";
import { useCustomerId } from "../hooks/useCustomerId";

export function Component() {
  const id = useCustomerId();
  if (id) return <CustomerAccountPage wishlist={<WishlistProducts />} />;

  return <>
    <HomeHeader breadcrumb={sectionLabels.wishlist} />
    <main className="content-logo-axis site-shell site-gutter py-8">
      <h1 className="text-2xl font-bold capitalize">{sectionLabels.wishlist}</h1>
      <Link to="/account" state={{ cartReturnTo: "/wishlist" }} className="my-6 block underline">Đăng nhập để xem sản phẩm yêu thích</Link>
    </main>
    <SiteFooter />
  </>;
}

function WishlistProducts() {
  const { query } = useWishlist();
  const error = query.error;
  const items = query.data ?? [];
  return <>
    {error && <p role="alert" className="my-5 text-sm text-red-700">{shopError(error)} <button className="underline" onClick={() => { void query.refetch(); }}>Tải lại</button></p>}
    {query.isLoading && <p className="my-6" role="status">Đang tải sản phẩm yêu thích…</p>}
    {query.data?.length === 0 && <section className="border-b border-neutral-200 py-16 text-center">
      <h3 className="text-xl font-bold">Chưa có sản phẩm yêu thích</h3>
      <p className="mt-3 text-sm text-neutral-500">Nhấn vào trái tim trên sản phẩm để lưu vào đây.</p>
    </section>}
    {items.length > 0 && <section aria-label="Danh sách yêu thích" className="@container mt-5">
      <div className="-mt-8 grid [--card-width:100cqw] @min-[292px]:[--card-width:calc((100cqw-0.75rem)/2)] @min-[600px]:[--card-width:calc((100cqw-2rem)/3)] @min-[840px]:[--card-width:calc((100cqw-3rem)/4)] grid-cols-1 gap-x-3 @min-[292px]:grid-cols-2 @min-[600px]:grid-cols-3 @min-[600px]:gap-x-4 @min-[840px]:grid-cols-4">
        {items.map(item => <ProductCard key={item.productId} wishlist
          product={{ ...item, id: item.productId, name: item.productName }} />)}
      </div>
    </section>}
  </>;
}
