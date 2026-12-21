import { ProductSizeGuide } from "../components/ProductSizeGuide";
import { ProductReviews } from "@/features/customer-account/components/ProductReviews";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useCartAccess } from "@/features/cart/model/useCartAccess";
import { CartSuccessDialog } from "@/features/cart/components/CartSuccessDialog";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { ProductSection } from "@/features/home/components/ProductSection";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { BagIcon, ChevronRightIcon, HeartIcon } from "@/features/home/components/home.icons";
import { useHomeData } from "@/features/home/hooks/useHomeData";
import type { HomeProduct } from "@/features/home/model/home.types";
import { useProductDetail } from "../hooks/useProductDetail";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { resolveProductColor } from "@/shared/lib/productColor";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";

const RECENTLY_VIEWED_KEY = "for-her-recently-viewed";
const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
const productTabs = [
  { id: "description", label: "Mô tả" },
  { id: "details", label: "Chi tiết sản phẩm" },
  { id: "reviews", label: "Đánh giá" },
] as const;
type ProductTabId = (typeof productTabs)[number]["id"];
function uniqueProducts(groups: HomeProduct[][]): HomeProduct[] {
  const products = new Map<string, HomeProduct>();

  for (const group of groups) {
    for (const product of group) {
      products.set(product.slug, product);
    }
  }

  return [...products.values()];
}

function readRecentlyViewed(): string[] {
  try {
    const value = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
    return value ? (JSON.parse(value) as string[]) : [];
  } catch {
    return [];
  }
}

function EmptyRecentlyViewed() {
  return (
    <section className="section-spacing" aria-labelledby="recently-viewed-title">
      <h2 id="recently-viewed-title" className="section-heading">Sản phẩm đã xem</h2>
      <div className="border border-dashed border-neutral-300 bg-neutral-50 px-6 py-10 text-center text-sm text-neutral-600">
        Các sản phẩm bạn đã xem trước đó sẽ xuất hiện tại đây.
      </div>
    </section>
  );
}

export function ProductDetailPage() {
  const { slug = "" } = useParams();
  return <ProductDetail key={slug} slug={slug} />;
}

function ProductDetail({ slug }: { slug: string }) {
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const homeQuery = useHomeData();
  const productQuery = useProductDetail(slug);
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColorId, setSelectedColorId] = useState<string | null>(null);
  const [wishlisted, setWishlisted] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [previousImage, setPreviousImage] = useState<string | null>(null);
  const [activeProductTab, setActiveProductTab] = useState<ProductTabId>("description");
  const [productInfoExpanded, setProductInfoExpanded] = useState(false);
  const [sizeError, setSizeError] = useState("");
  const [cartDialogOpen, setCartDialogOpen] = useState(false);
  const thumbnailRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { canShop, addCartItem, cartError } = useCartAccess();

  const allProducts = useMemo(
    () => {
      const home = homeQuery.data;
      const homeProducts = home
        ? uniqueProducts([
            home.newArrivals,
            home.aoDaiProducts,
            home.officeProducts,
            home.dressProducts,
          ])
        : [];

      return uniqueProducts([
        productQuery.data ? [productQuery.data] : [],
        homeProducts,
      ]);
    },
    [homeQuery.data, productQuery.data],
  );
  const product = productQuery.data;
  const recentSlugs = useMemo(() => (slug ? readRecentlyViewed() : []), [slug]);

  useEffect(() => {
    if (!product) return;

    const nextHistory = [product.slug, ...recentSlugs.filter((item) => item !== product.slug)].slice(0, 10);
    window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(nextHistory));
  }, [product, recentSlugs]);

  const similarProducts = useMemo(() => {
    if (!product) return [];

    const productColors = new Set(product.colors.map((color) => color.id));
    return allProducts
      .filter((item) => item.id !== product.id)
      .sort((left, right) => {
        const leftMatches = left.colors.filter((color) => productColors.has(color.id)).length;
        const rightMatches = right.colors.filter((color) => productColors.has(color.id)).length;
        return rightMatches - leftMatches;
      })
      .slice(0, 5);
  }, [allProducts, product]);

  const recentlyViewedProducts = useMemo(() => {
    const productsBySlug = new Map(allProducts.map((item) => [item.slug, item]));
    return recentSlugs
      .filter((item) => item !== slug)
      .map((item) => productsBySlug.get(item))
      .filter((item): item is HomeProduct => Boolean(item))
      .slice(0, 5);
  }, [allProducts, recentSlugs, slug]);

  useEffect(() => {
    const activeThumbnail = thumbnailRefs.current[selectedImageIndex];
    if (!activeThumbnail) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    activeThumbnail.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [selectedImageIndex]);

  if (productQuery.isLoading) {
    return (
      <div className="min-h-screen bg-white text-neutral-900">
        <HomeHeader />
        <main className="site-shell site-gutter py-20 text-center text-sm text-neutral-600">
          Đang tải sản phẩm...
        </main>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-white text-neutral-900">
        <HomeHeader />
        <main className="site-shell site-gutter py-20 text-center">
          <h1 className="text-2xl font-bold">Không tìm thấy sản phẩm</h1>
          <a href="/" className="mt-6 inline-flex min-h-11 items-center bg-neutral-900 px-6 text-sm font-bold text-white">
            Về trang chủ
          </a>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const productColors = product.colors.map((color) => ({
    ...color,
    ...resolveProductColor(product.name, color),
  }));
  const selectedColor = productColors.find((color) => color.id === selectedColorId)
    ?? productColors.find(color => color.available) ?? productColors[0];
  const soldOut = !selectedColor?.available;
  const galleryImages = product.images.map((image) => resolveAssetUrl(image.url));
  const selectedImage = galleryImages[Math.min(selectedImageIndex, galleryImages.length - 1)];
  const variantsByDisplayOrder = (product.variants ?? []).filter((variant) =>
    variant.colorId === selectedColor?.id).sort((left, right) => {
    const leftIndex = SIZE_ORDER.indexOf(left.sizeCode.toUpperCase());
    const rightIndex = SIZE_ORDER.indexOf(right.sizeCode.toUpperCase());
    return (leftIndex === -1 ? SIZE_ORDER.length : leftIndex) - (rightIndex === -1 ? SIZE_ORDER.length : rightIndex);
  });
  const productSizes = [...new Set(
    variantsByDisplayOrder
      .map((variant) => variant.sizeCode.trim().toUpperCase())
      .filter(Boolean),
  )];
  const availableBySize = new Map(variantsByDisplayOrder
    .filter(variant => variant.available)
    .map(variant => [variant.sizeCode.trim().toUpperCase(), variant]));
  const selectedVariant = availableBySize.get(selectedSize);
  const displayedSku = [...new Set([product.baseCode, ...(product.additionalSkus ?? [])])].join(", ");
  const discounted = product.discountPercent > 0 && product.salePrice < product.price;
  const selectGalleryImage = (nextIndex: number) => {
    if (!selectedImage || nextIndex === selectedImageIndex) return;
    setPreviousImage(selectedImage);
    setSelectedImageIndex(nextIndex);
  };
  const addToCart = async () => {
    if (!canShop()) return;
    if (!selectedSize) {
      setSizeError("Vui lòng chọn kích cỡ trước khi thêm vào giỏ.");
      return;
    }

    if (!selectedVariant || selectedVariant.colorId !== selectedColor?.id) {
      setSizeError("Màu và size đã chọn không còn hàng. Vui lòng chọn lại.");
      return;
    }
    const added = await addCartItem({
      variantId: selectedVariant.id,
      sku: selectedVariant.sku,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      imageUrl: selectedImage ?? "",
      colorId: selectedColor?.id ?? "",
      colorName: selectedColor?.name ?? "Chưa cập nhật",
      size: selectedSize,
      unitPrice: product.salePrice,
      originalPrice: product.price,
      quantity,
    });
    setSizeError("");
    if (added) setCartDialogOpen(true);
  };

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#product-detail" className="skip-link">Đi đến chi tiết sản phẩm</a>
      <HomeHeader />

      <main id="product-detail" className="content-logo-axis site-shell site-gutter pb-16 pt-8 sm:pt-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,41.125rem)_minmax(22rem,1fr)] lg:gap-10 xl:gap-14">
          <section aria-label="Hình ảnh sản phẩm" className="min-w-0">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7.5rem] sm:items-center">
              <div className="relative w-full overflow-hidden">
                {selectedImage ? (
                  <img
                    key={selectedImage}
                    src={selectedImage}
                    alt={`${product.name} - ảnh ${selectedImageIndex + 1}`}
                    className="product-detail-image-enter block h-auto max-h-none w-full object-contain"
                    fetchPriority="high"
                    onError={(event) => {
                      event.currentTarget.hidden = true;
                    }}
                  />
                ) : (
                  <div className="flex min-h-80 items-center justify-center bg-neutral-50 px-6 text-center text-sm text-neutral-500">
                    Sản phẩm chưa có hình ảnh.
                  </div>
                )}
                {previousImage && previousImage !== selectedImage && (
                  <img
                    key={previousImage}
                    src={previousImage}
                    alt=""
                    aria-hidden="true"
                    className="product-detail-image-exit pointer-events-none absolute inset-0 z-10 size-full object-contain"
                    onAnimationEnd={() => {
                      setPreviousImage((current) => current === previousImage ? null : current);
                    }}
                    onError={(event) => {
                      event.currentTarget.hidden = true;
                    }}
                  />
                )}
                {galleryImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="absolute left-3 top-1/2 z-20 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/85 text-neutral-900 opacity-40 shadow-[0_4px_18px_rgba(0,0,0,0.18)] backdrop-blur-sm transition-opacity duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 sm:left-4"
                      aria-label="Xem ảnh trước"
                      onClick={() => selectGalleryImage((selectedImageIndex - 1 + galleryImages.length) % galleryImages.length)}
                    >
                      <ChevronRightIcon className="size-6 rotate-180" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 z-20 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/85 text-neutral-900 opacity-40 shadow-[0_4px_18px_rgba(0,0,0,0.18)] backdrop-blur-sm transition-opacity duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 sm:right-4"
                      aria-label="Xem ảnh tiếp theo"
                      onClick={() => selectGalleryImage((selectedImageIndex + 1) % galleryImages.length)}
                    >
                      <ChevronRightIcon className="size-6" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>

              <div
                className="grid grid-cols-3 gap-2 sm:flex sm:max-h-[41.5rem] sm:self-center sm:flex-col sm:overflow-y-auto sm:overscroll-contain sm:pr-1"
                aria-label="Chọn hình ảnh sản phẩm"
              >
                {galleryImages.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    ref={(element) => {
                      thumbnailRefs.current[index] = element;
                    }}
                    type="button"
                    className="relative block h-auto w-full shrink-0 cursor-pointer overflow-hidden border-0 bg-transparent p-0 leading-none outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
                    aria-label={`Xem ảnh ${index + 1} của ${product.name}`}
                    aria-pressed={selectedImageIndex === index}
                    onClick={() => selectGalleryImage(index)}
                  >
                    <img
                      src={image}
                      alt=""
                      className={`block h-auto w-full object-contain transition-opacity duration-300 ${selectedImageIndex === index ? "opacity-100" : "opacity-40"}`}
                      loading={index === 0 ? "eager" : "lazy"}
                      onError={(event) => {
                        event.currentTarget.hidden = true;
                      }}
                    />
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section aria-labelledby="product-title" className="min-w-0 lg:pt-2">
            <h1 id="product-title" className="text-2xl font-extrabold uppercase leading-tight sm:text-3xl">
              {product.name}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-neutral-500">
              <p>SKU: {displayedSku}</p>
              <div className="flex items-center gap-1" aria-label="Chưa có đánh giá">
                <span className="flex items-center text-[#e9aa3d]" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((star) => (
                    <svg key={star} viewBox="0 0 24 24" className="size-4 fill-current">
                      <path d="m12 2.6 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.6Z" />
                    </svg>
                  ))}
                </span>
                <span className="ml-1">(0 đánh giá)</span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 tabular-nums">
              <span className="text-[27px] font-extrabold">{formatCurrency(product.salePrice)}</span>
              {discounted && (
                <>
                  <del className="text-[13px] text-neutral-400">{formatCurrency(product.price)}</del>
                  <span className="rounded-full bg-[#fff1f3] px-3 py-1 text-xs font-bold text-[#9f2845]">
                    -{product.discountPercent}%
                  </span>
                </>
              )}
            </div>
            {discounted && (
              <p className="mt-2 text-sm font-normal text-[#b31f29] tabular-nums">
                Tiết kiệm được {formatCurrency(product.price - product.salePrice)}
              </p>
            )}

            <fieldset className="mt-7">
              <legend className="text-sm font-bold">Màu sắc: {selectedColor?.name ?? "Chưa cập nhật"}</legend>
              <div className="mt-3 flex flex-wrap gap-3">
                {productColors.map((color) => {
                  const selected = (selectedColor?.id ?? "default") === color.id;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      className="size-9 cursor-pointer rounded-full p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
                      aria-label={`Chọn màu ${color.name}${color.available ? "" : " (hết hàng)"}`}
                      title={color.available ? color.name : `${color.name} (hết hàng)`}
                      aria-pressed={selected}
                      onClick={() => {
                        if (color.id === selectedColor?.id) return;
                        setPreviousImage(selectedImage ?? null);
                        setSelectedColorId(color.id);
                        const colorImageIndex = product.images.findIndex((image) => image.colorId === color.id);
                        if (colorImageIndex >= 0) setSelectedImageIndex(colorImageIndex);
                        setSizeError("");
                        if (!product.variants.some((variant) => variant.available && variant.colorId === color.id &&
                          variant.sizeCode.toUpperCase() === selectedSize)) setSelectedSize("");
                      }}
                    >
                      <span className="flex size-full items-center justify-center rounded-full border border-neutral-300" style={{ backgroundColor: color.hex }} aria-hidden="true">
                        {selected && <svg viewBox="0 0 20 20" className="size-4" fill="none" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m4 10 4 4 8-8" stroke="#333" strokeWidth="4" />
                          <path d="m4 10 4 4 8-8" stroke="white" strokeWidth="2" />
                        </svg>}
                      </span>
                    </button>
                  );
                })}
                {product.colors.length === 0 && (
                  <p className="text-sm text-neutral-500">Sản phẩm chưa có thông tin màu sắc.</p>
                )}
              </div>
              {soldOut && selectedColor && (
                <p role="status" className="mt-3 text-sm font-semibold text-[#b31f29]">
                  Màu {selectedColor.name} đã hết hàng.
                </p>
              )}
            </fieldset>

            <fieldset className="mt-7">
              <legend className="text-sm font-bold">Size{selectedVariant ? `: ${selectedSize}` : ""}</legend>
              <div className="mt-3 flex flex-wrap gap-3">
                {productSizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    disabled={!availableBySize.has(size)}
                    className={`min-h-11 min-w-12 cursor-pointer border px-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40 ${selectedVariant && selectedSize === size ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 bg-white"}`}
                    aria-pressed={Boolean(selectedVariant) && selectedSize === size}
                    onClick={() => {
                      setSelectedSize(size);
                      setSizeError("");
                    }}
                  >
                    {size}
                  </button>
                ))}
                {productSizes.length === 0 && !soldOut && (
                  <p role="status" className="text-sm text-neutral-500">Sản phẩm chưa có thông tin size.</p>
                )}
              </div>
              {(sizeError || cartError) && <p className="mt-3 text-xs font-semibold text-[#b31f29]" role="alert">{sizeError || cartError}</p>}
              <div className="mt-3">
                <button type="button" aria-haspopup="dialog" onClick={() => setSizeGuideOpen(true)} className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs text-[#2f66e5] underline decoration-1 underline-offset-4 [&::-webkit-details-marker]:hidden">
                  <svg
                    viewBox="0 0 24 24"
                    className="size-[18px] shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m3 15 12-12 6 6L9 21l-6-6Z" />
                    <path d="m8.5 9.5 2 2M11.5 6.5l2 2M5.5 12.5l2 2" />
                  </svg>
                  Hướng dẫn chọn size
                </button>
                {sizeGuideOpen && <ProductSizeGuide key={product.id} productId={product.id} productName={product.name}
                  onClose={() => setSizeGuideOpen(false)} />}
              </div>
            </fieldset>

            <fieldset disabled={soldOut} className="mt-7 flex items-center gap-5 disabled:opacity-50">
              <span className="text-sm font-bold">Số lượng</span>
              <div className="inline-grid grid-cols-3 overflow-hidden rounded-full border border-neutral-300">
                <button type="button" className="size-11 cursor-pointer text-lg font-bold transition-[background-color,box-shadow] duration-150 hover:bg-neutral-200 active:bg-[#dcdcdc] active:shadow-inner" aria-label="Giảm số lượng" onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
                <output className="flex size-11 items-center justify-center border-x border-neutral-300 text-sm tabular-nums" aria-live="polite">{quantity}</output>
                <button type="button" className="size-11 cursor-pointer text-lg font-bold transition-[background-color,box-shadow] duration-150 hover:bg-neutral-200 active:bg-[#dcdcdc] active:shadow-inner" aria-label="Tăng số lượng" onClick={() => setQuantity((value) => value + 1)}>+</button>
              </div>
            </fieldset>

            <div className="mt-8 flex flex-wrap gap-2">
              <button type="button" disabled={soldOut} className="disabled:opacity-50 disabled:cursor-not-allowed min-h-12 w-fit cursor-pointer whitespace-nowrap rounded-bl-[20px] rounded-tr-[20px] border border-neutral-900 bg-neutral-900 px-[10px] text-xs font-bold uppercase tracking-wide text-white transition-colors duration-200 hover:bg-white hover:text-neutral-900">Mua ngay</button>
              <button type="button" disabled={soldOut} className="disabled:opacity-50 disabled:cursor-not-allowed inline-flex min-h-12 w-fit cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-bl-[20px] rounded-tr-[20px] border border-neutral-900 bg-white px-[10px] text-xs font-bold uppercase tracking-wide text-neutral-900 transition-colors duration-200 hover:bg-neutral-900 hover:text-white" onClick={addToCart}>
                <BagIcon className="size-5" /> Thêm vào giỏ
              </button>
              <button
                type="button"
                className={`inline-flex min-h-12 w-fit cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-bl-[20px] rounded-tr-[20px] border border-neutral-900 px-[10px] text-xs font-bold uppercase transition-colors duration-200 hover:bg-neutral-900 hover:text-white ${wishlisted ? "text-[#b31f29]" : "text-neutral-800"}`}
                aria-label={wishlisted ? "Bỏ khỏi yêu thích" : "Thêm vào yêu thích"}
                aria-pressed={wishlisted}
                onClick={() => setWishlisted((value) => !value)}
              >
                <HeartIcon className="size-5" filled={wishlisted} />
                <span>Yêu thích</span>
              </button>
            </div>
            <CartSuccessDialog open={cartDialogOpen} quantity={quantity} onClose={() => setCartDialogOpen(false)} />

            <div className="relative mt-9 border-y border-neutral-200">
              <div className="grid grid-cols-3 border-b border-neutral-200" role="tablist" aria-label="Thông tin sản phẩm">
                {productTabs.map((tab) => {
                  const active = activeProductTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      id={`product-tab-${tab.id}`}
                      aria-selected={active}
                      aria-controls={`product-panel-${tab.id}`}
                      className={`relative min-h-12 cursor-pointer px-2 text-center text-xs font-bold sm:text-sm ${active ? "text-neutral-900 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-neutral-900" : "text-neutral-600"}`}
                      onClick={() => {
                        setActiveProductTab(tab.id);
                        setProductInfoExpanded(true);
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {productInfoExpanded && (
                <div
                  id={`product-panel-${activeProductTab}`}
                  role="tabpanel"
                  aria-labelledby={`product-tab-${activeProductTab}`}
                  className="min-h-28 px-1 py-6 text-sm leading-7 text-neutral-600"
                >
                  {activeProductTab === "description" && (
                    <p className="whitespace-pre-line">{product.description?.trim() || "Sản phẩm chưa có mô tả."}</p>
                  )}
                  {activeProductTab === "details" && (
                    <div className="space-y-4">
                      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
                        <dt className="font-semibold text-neutral-900">SKU</dt>
                        <dd>{displayedSku}</dd>
                        <dt className="font-semibold text-neutral-900">Size</dt>
                        <dd>{productSizes.join(", ") || "Chưa cập nhật"}</dd>
                        <dt className="font-semibold text-neutral-900">Màu sắc</dt>
                        <dd>{productColors.map((color) => color.name).join(", ") || "Chưa cập nhật"}</dd>
                      </dl>
                      {product.productDetails?.trim() && (
                        <p className="whitespace-pre-line">{product.productDetails}</p>
                      )}
                    </div>
                  )}
                  {activeProductTab === "reviews" && (
                    <ProductReviews productId={product.id} productName={product.name} variantIds={product.variants.map((variant) => variant.id)} />
                  )}
                </div>
              )}

              {!productInfoExpanded && <div className="h-8" aria-hidden="true" />}
              <button
                type="button"
                className="absolute bottom-0 left-1/2 flex size-10 -translate-x-1/2 translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-900"
                aria-label={productInfoExpanded ? "Thu gọn thông tin sản phẩm" : "Mở rộng thông tin sản phẩm"}
                aria-expanded={productInfoExpanded}
                onClick={() => setProductInfoExpanded((value) => !value)}
              >
                <ChevronRightIcon className={`size-5 transition-transform duration-200 ${productInfoExpanded ? "-rotate-90" : "rotate-90"}`} aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>

        <ProductSection
          id="similar-products"
          title="Sản phẩm tương tự"
          products={similarProducts}
          showViewAll={false}
        />

        {recentlyViewedProducts.length ? (
          <ProductSection
            id="recently-viewed-products"
            title="Sản phẩm đã xem"
            products={recentlyViewedProducts}
            showViewAll={false}
          />
        ) : (
          <EmptyRecentlyViewed />
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
