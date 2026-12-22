import { useQuery } from "@tanstack/react-query";
import { httpClient } from "@/shared/api/httpClient";
import { useEffect, useRef, useState } from "react";
import { CartSuccessDialog } from "@/features/cart/components/CartSuccessDialog";
import { useCartAccess } from "@/features/cart/model/useCartAccess";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { resolveProductColor } from "@/shared/lib/productColor";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import type { HomeProduct } from "../model/home.types";
import { BagIcon, HeartIcon } from "./home.icons";

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];

interface ProductCardProps {
  readonly wishlist?: boolean;
  readonly product: Omit<HomeProduct, "baseCode" | "categoryId" | "isWishlisted" | "variants"> & { variants?: HomeProduct["variants"] };
}

export function ProductCard({ product, wishlist = false }: ProductCardProps) {
  const [sizePickerOpen, setSizePickerOpen] = useState(false);
  const [cartDialogOpen, setCartDialogOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [selectedColorId, setSelectedColorId] = useState<string | null>(null);
  const sizePickerRef = useRef<HTMLDivElement>(null);
  const { canShop, addCartItem, cartError, wishlisted, toggleFavorite, favoritePending } = useCartAccess(product.id);
  const isDiscounted =
    product.discountPercent > 0 && product.salePrice < product.price;
  // Wishlist items include color availability but no size or variant IDs.
  const detail = useQuery({
    queryKey: ["quick-sizes", product.id],
    enabled: !product.variants && sizePickerOpen,
    queryFn: async () => (await httpClient.get<{data: HomeProduct}>("/products/" + product.id)).data.data,
  });
  const variants = product.variants ?? detail.data?.variants;
  const imageColorOrder = new Map<string, number>();
  for (const image of product.images) {
    if (image.colorId && !imageColorOrder.has(image.colorId)) {
      imageColorOrder.set(image.colorId, imageColorOrder.size);
    }
  }
  const displayColors = [...product.colors]
    .sort((left, right) => (imageColorOrder.get(left.id) ?? Infinity) - (imageColorOrder.get(right.id) ?? Infinity))
    .map((color) => ({
    ...color,
    ...resolveProductColor(product.name, color),
  }));

  const firstAvailable = displayColors.find((color) =>
    variants
      ? variants.some((variant) => variant.colorId === color.id && variant.available && variant.sizeCode.trim())
      : color.available,
  );
  const activeColorId = selectedColorId ?? firstAvailable?.id ?? displayColors[0]?.id ?? product.images[0]?.colorId;
  const primaryImage = (product.images.find((image) => image.colorId === activeColorId) ?? product.images[0])?.url;
  // Keep the selected swatch visible even if the first four colors are sold out.
  const visibleColors = firstAvailable && displayColors.indexOf(firstAvailable) >= 4
    ? [...displayColors.slice(0, 3), firstAvailable]
    : displayColors.slice(0, 4);
  const availableVariants = (variants ?? []).filter(
    (variant) => variant.available && (!activeColorId || variant.colorId === activeColorId),
  );
  const availableSizes = [
    ...new Set(
      availableVariants
        .map((variant) => variant.sizeCode.trim().toUpperCase())
        .filter(Boolean),
    ),
  ].sort((left, right) => {
    const leftIndex = SIZE_ORDER.indexOf(left);
    const rightIndex = SIZE_ORDER.indexOf(right);
    return (
      (leftIndex === -1 ? SIZE_ORDER.length : leftIndex) -
      (rightIndex === -1 ? SIZE_ORDER.length : rightIndex)
    );
  });
  const soldOut = variants ? availableSizes.length === 0
    : !product.colors.some(color => color.id === activeColorId && color.available);
  const label = product.isNew ? "NEW" : product.isBestSeller ? "BEST SELLER" : null;
  useEffect(() => {
    if (!sizePickerOpen) return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!sizePickerRef.current?.contains(event.target as Node))
        setSizePickerOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSizePickerOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [sizePickerOpen]);

  const addSizeToCart = async (size: string) => {
    const variant = availableVariants.find(
      (item) => item.sizeCode.trim().toUpperCase() === size,
    );
    if (!variant) return;

    setSizePickerOpen(false);
    const added = await addCartItem({
      variantId: variant.id,
      quantity: 1,
    });
    if (added) setCartDialogOpen(true);
  };

  return (
    <article className={wishlist ? "group min-w-0 mt-8 grid row-span-6 grid-rows-subgrid" : "group min-w-0 max-md:grid max-md:row-span-6 max-md:grid-rows-subgrid"}>
      <div className="relative bg-[#f3f1ed]">
        <a
          href={`/products/${product.slug}`}
          className="block aspect-[3/4] overflow-hidden"
        >
          {primaryImage && !imageFailed ? (
            <img
              src={resolveAssetUrl(primaryImage)}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02] motion-reduce:transform-none motion-reduce:transition-none"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center px-4 text-center text-sm font-semibold text-neutral-500">
              Chưa có ảnh
            </span>
          )}
        </a>

        {label && <span className="product-ribbon">{label}</span>}

        <button
          type="button"
          className={`absolute right-2 top-2 flex size-10 max-md:size-8 cursor-pointer items-center justify-center rounded-full bg-white/95 shadow-sm transition-colors duration-500 hover:text-[#b31f29] ${wishlisted ? "text-[#b31f29]" : "text-neutral-700"}`}
          aria-label={
            wishlisted
              ? `Bỏ yêu thích ${product.name}`
              : `Yêu thích ${product.name}`
          }
          aria-pressed={wishlisted}
          disabled={favoritePending} onClick={toggleFavorite}
        >
          <HeartIcon className="size-5 max-md:size-4" filled={wishlisted} />
        </button>
      </div>

      <div className={wishlist ? "grid row-span-4 grid-rows-subgrid pt-3" : "pt-3 max-md:pt-2 max-md:grid max-md:row-span-4 max-md:grid-rows-subgrid"}>
        <div
          className="mb-3 max-md:mb-2 flex min-h-6 items-center gap-1"
          aria-label={`Màu sắc: ${displayColors.map((color) => color.name).join(", ")}`}
        >
          {visibleColors.map((color) => (
            <button
              type="button"
              key={color.id}
              className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neutral-900"
              title={color.name}
              aria-label={`Chọn màu ${color.name} cho ${product.name}`}
              aria-pressed={activeColorId === color.id}
              onClick={() => {
                setSelectedColorId(color.id);
                setImageFailed(false);
                setSizePickerOpen(false);
              }}
            >
              <span className="flex size-[18px] shrink-0 items-center justify-center rounded-full border border-neutral-300" style={{ backgroundColor: color.hex }} aria-hidden="true">
                {activeColorId === color.id && <svg viewBox="0 0 20 20" className="size-3" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m4 10 4 4 8-8" stroke="#333" strokeWidth="4" />
                  <path d="m4 10 4 4 8-8" stroke="white" strokeWidth="2" />
                </svg>}
              </span>
            </button>
          ))}
        </div>

        <a
          href={`/products/${product.slug}`}
          className={`line-clamp-2 font-semibold text-neutral-700 capitalize ${wishlist ? "text-[clamp(0.8125rem,calc(var(--card-width)*0.054),0.95rem)] leading-snug wrap-anywhere" : "md:min-h-6 md:text-[0.95rem] md:leading-5 text-[13px] leading-snug wrap-anywhere"}`}
        >
          {product.name}
        </a>

        <div className={`mt-1 tabular-nums ${wishlist ? "min-h-8" : "md:min-h-8 md:mt-2"}`}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <span className={`font-bold text-neutral-950 ${wishlist ? "text-[clamp(0.875rem,calc(var(--card-width)*0.06),1rem)]" : "text-sm md:text-[16px]"}`}>
              {formatCurrency(product.salePrice)}
            </span>
            {isDiscounted && (
              <>
                <del className="text-[12px] font-normal text-neutral-400">
                  {formatCurrency(product.price)}
                </del>
                <span className="rounded-2xl bg-[#fff1f3] px-2.5 py-1.5 text-xs font-bold text-[#9f2845]">
                  -{product.discountPercent}%
                </span>
              </>
            )}
          </div>
        </div>

        <div className={`mt-3 grid gap-2 ${wishlist ? "grid-cols-[minmax(0,1fr)_clamp(40px,calc(var(--card-width)*0.22),48px)] [&>:first-child]:px-1 [&>:first-child]:text-center [&>:first-child]:text-[clamp(0.6875rem,calc(var(--card-width)*0.05),0.75rem)]" : "grid-cols-[minmax(0,1fr)_40px] md:grid-cols-[1fr_48px] max-md:[&>:first-child]:px-1 max-md:[&>:first-child]:text-[11px] max-md:[&>:first-child]:min-h-10 max-md:[&>div>button]:min-h-10 max-md:[&>div>button>svg]:size-5"}`}>
          {soldOut ? (
            <button type="button" disabled className="min-h-12 cursor-not-allowed border border-neutral-300 bg-neutral-200 px-3 text-xs font-bold uppercase tracking-wide text-neutral-400">
              Hết hàng
            </button>
          ) : (
            <a
              href={`/products/${product.slug}`}
              className="flex min-h-12 items-center justify-center border border-neutral-900 bg-neutral-900 px-3 text-xs font-bold uppercase tracking-wide text-white transition-colors duration-200 hover:bg-white hover:text-neutral-900"
            >
              Mua ngay
            </a>
          )}
          <div ref={sizePickerRef} className="relative">
            {sizePickerOpen && !soldOut && (
              <div
                id={`quick-size-${product.id}`}
                className="absolute bottom-[calc(100%+0.5rem)] right-0 z-30 w-max border border-neutral-200 bg-white py-1 shadow-[0_12px_32px_rgba(0,0,0,0.14)]"
                aria-label={`Chọn size cho ${product.name}`}
              >
                {!variants && (detail.isError
                  ? <button className="p-3 text-sm" onClick={() => void detail.refetch()}>Thử lại</button>
                  : <p className="p-3 text-sm" role="status">Đang tải size…</p>)}
                {availableSizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    className="group/size flex min-h-11 w-full cursor-pointer items-center justify-center px-[17px] text-sm font-semibold text-neutral-500 transition-colors duration-150 hover:bg-[#fafafa] hover:text-neutral-900 focus-visible:bg-[#fafafa] focus-visible:text-neutral-900 focus-visible:outline-none"
                    onClick={() => addSizeToCart(size)}
                  >
                    <span className="transition-transform duration-150 group-hover/size:translate-x-1 group-focus-visible/size:translate-x-1">
                      {size}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <button
              key={soldOut ? "sold-out" : "available"}
              type="button"
              className={`flex min-h-12 w-full cursor-pointer items-center justify-center border border-neutral-900 transition-colors duration-200 hover:bg-white hover:text-neutral-900 disabled:cursor-not-allowed disabled:border-neutral-300 disabled:bg-neutral-200 disabled:text-neutral-400 ${sizePickerOpen ? "bg-white text-neutral-900" : "bg-neutral-900 text-white"}`}
              aria-label={`Chọn size để thêm ${product.name} vào giỏ`}
              aria-expanded={sizePickerOpen}
              aria-controls={`quick-size-${product.id}`}
              disabled={soldOut}
              onClick={() => {
                if (canShop()) setSizePickerOpen(open => !open);
              }}
            >
              <BagIcon className="size-6" />
            </button>
          </div>
        </div>
      </div>
      {cartError && <p role="alert" className="mt-2 text-xs text-[#b31f29]">{cartError}</p>}
      <CartSuccessDialog
        open={cartDialogOpen}
        onClose={() => setCartDialogOpen(false)}
      />
    </article>
  );
}
