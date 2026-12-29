import { AccountPagination } from "./AccountPagination";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getAccessToken, getAuthAccount } from "@/features/auth/model/auth.session";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { fetchMyOrders, fetchProductReviewStats, fetchProductReviews, submitProductReview, uploadReviewImage } from "../api/customer-account.api";
import type { ReviewSubmission } from "../types/customer-account.types";

function RatingStars({ rating, label }: { rating: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-[#9f2845]" aria-label={label}>
      {Array.from({ length: 5 }, (_, index) => <span key={index} aria-hidden="true" className={index < rating ? "opacity-100" : "opacity-25"}>★</span>)}
    </span>
  );
}

function ReviewPhoto({ file, remove, disabled }: Readonly<{ file: File; remove: () => void; disabled: boolean }>) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const preview = URL.createObjectURL(file);
    if (image.current) image.current.src = preview;
    return () => URL.revokeObjectURL(preview);
  }, [file]);
  return (
    <div className="relative">
      <img ref={image} className="size-20 rounded-lg border border-neutral-200 object-cover" alt={file.name} />
      <button type="button" disabled={disabled} aria-label={"Gỡ ảnh " + file.name} className="absolute right-1 top-1 size-6 rounded-full bg-white shadow hover:text-red-700" onClick={remove}>×</button>
    </div>
  );
}

export function ProductReviews({ productId, productName, variantIds }: {
  productId: string;
  productName: string;
  variantIds: string[];
}) {
  const authenticatedCustomer = Boolean(getAccessToken() && getAuthAccount()?.role === "CUSTOMER");
  const [page, setPage] = useState(1);
  const [photos, setPhotos] = useState<File[]>([]);
  const uploads = useRef(new WeakMap<File, string>());
  function addPhotos(files: File[]) {
    setSubmission(null);
    setFormMessage("");
    if (photos.length + files.length > 5) return setFormMessage("Bạn chỉ có thể đính kèm tối đa 5 ảnh.");
    if (files.some(file => !["image/jpeg", "image/png"].includes(file.type) || !file.size || file.size > 5 * 1024 * 1024)) {
      return setFormMessage("Vui lòng chọn ảnh JPG hoặc PNG, tối đa 5 MB mỗi ảnh.");
    }
    setPhotos([...photos, ...files]);
  }
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [orderItemId, setOrderItemId] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [submission, setSubmission] = useState<ReviewSubmission | null>(null);
  const reviewQuery = useQuery({
    queryKey: ["product-reviews", productId, page],
    queryFn: () => fetchProductReviews(productId, page),
  });
  const statsQuery = useQuery({
    queryKey: ["product-review-stats", productId],
    queryFn: () => fetchProductReviewStats(productId),
  });
  const ordersQuery = useQuery({
    queryKey: ["customer-orders", "review-eligibility", getAuthAccount()?.id],
    queryFn: () => fetchMyOrders(),
    enabled: authenticatedCustomer,
  });
  const reviewableItems = useMemo(() => {
    const productVariants = new Set(variantIds);
    return (ordersQuery.data?.items ?? [])
      .filter((order) => order.status === "DELIVERED" && order.deliveryStatus === "DELIVERED")
      .flatMap((order) => order.items
        .filter((item) => productVariants.has(item.variantId))
        .map((item) => ({ ...item, orderCode: order.code })))
      .filter((item, index, all) => all.findIndex((candidate) => candidate.id === item.id) === index);
  }, [ordersQuery.data, variantIds]);
  const createReview = useMutation({
    mutationFn: async (draft: Omit<Parameters<typeof submitProductReview>[0], "imageFileIds">) => {
      const imageFileIds: string[] = [];
      for (const file of photos) {
        const id = uploads.current.get(file) ?? await uploadReviewImage(file);
        uploads.current.set(file, id);
        imageFileIds.push(id);
      }
      return submitProductReview({ ...draft, imageFileIds });
    },
    onSuccess: (result) => {
      setSubmission(result);
      setPhotos([]);
      setFormMessage("");
      setComment("");
      setOrderItemId("");
    },
    onError: (error: unknown) => {
      const response = (error as { response?: { data?: { error?: { message?: string }; message?: string } } })?.response?.data;
      setFormMessage(response?.error?.message ?? response?.message ?? "Chưa thể gửi đánh giá. Vui lòng kiểm tra đơn hàng và thử lại.");
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (createReview.isPending) return;
    setSubmission(null);
    setFormMessage("");
    if (!orderItemId) {
      setFormMessage("Vui lòng chọn sản phẩm trong đơn đã giao.");
      return;
    }
    const trimmedComment = comment.trim();
    if (!trimmedComment) {
      setFormMessage("Vui lòng chia sẻ cảm nhận của bạn.");
      return;
    }
    createReview.mutate({ orderItemId, rating, comment: trimmedComment });
  }

  const stats = statsQuery.data;
  return (
    <section className="@container mt-2 space-y-7 text-neutral-800" aria-label={`Đánh giá ${productName}`}>
      <div className="grid gap-5 rounded-xl border border-neutral-200 bg-[#fcfbfa] p-4 sm:grid-cols-[minmax(0,1fr)_minmax(220px,0.85fr)] sm:p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">Đánh giá khách hàng</p>
          {statsQuery.isLoading ? <p className="mt-3 text-sm text-neutral-500">Đang tải điểm đánh giá…</p> : stats ? (
            <div className="mt-2 flex items-end gap-3">
              <span className="text-4xl font-bold tabular-nums text-neutral-900">{stats.averageRating.toFixed(1)}</span>
              <div className="pb-1"><RatingStars rating={Math.round(stats.averageRating)} label={`${stats.averageRating.toFixed(1)} trên 5 sao`} /><p className="mt-1 text-xs text-neutral-500">{stats.total} đánh giá</p></div>
            </div>
          ) : <p className="mt-3 text-sm text-neutral-500">Chưa có thống kê đánh giá.</p>}
        </div>
        {stats && <div className="space-y-1.5" aria-label="Phân bố điểm đánh giá">
          {[5, 4, 3, 2, 1].map((stars) => {
            const count = stats.byRating[String(stars) as keyof typeof stats.byRating] ?? 0;
            const width = stats.total ? `${(count / stats.total) * 100}%` : "0%";
            return <div key={stars} className="flex items-center gap-2 text-xs text-neutral-500"><span className="w-5 text-right">{stars}★</span><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200"><div className="h-full rounded-full bg-[#9f2845]" style={{ width }} /></div><span className="w-5 text-right tabular-nums">{count}</span></div>;
          })}
        </div>}
      </div>

      {authenticatedCustomer && ordersQuery.isError && (
        <p className="text-sm text-[#b31f29]" role="alert">Không thể kiểm tra đơn hàng của bạn lúc này.</p>
      )}
      {authenticatedCustomer && reviewableItems.length > 0 && (
        <div className="rounded-xl border border-neutral-200 p-4 sm:p-5">
          <h3 className="text-base font-bold text-neutral-900">Chia sẻ trải nghiệm của bạn</h3>
          <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
            <label className="block text-sm font-semibold" htmlFor={`review-order-item-${productId}`}>
              Sản phẩm đã nhận
              <select
                disabled={createReview.isPending}
                id={`review-order-item-${productId}`}
                value={orderItemId}
                onChange={(event) => setOrderItemId(event.target.value)}
                className="mt-2 min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 font-normal outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
                required
              >
                <option value="">Chọn dòng hàng trong đơn đã giao</option>
                {reviewableItems.map((item) => <option key={item.id} value={item.id}>{item.orderCode} · {item.colorName}, size {item.sizeCode}</option>)}
              </select>
            </label>
            <fieldset disabled={createReview.isPending}>
              <legend className="text-sm font-semibold">Mức độ hài lòng</legend>
              <div className="mt-1 flex gap-1" role="radiogroup" aria-label="Chọn số sao">
                {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" role="radio" aria-checked={rating === value} aria-label={`${value} sao`} onClick={() => setRating(value)} className={`min-h-10 min-w-10 rounded-full text-2xl transition hover:bg-[#fff1f3] ${rating >= value ? "text-[#9f2845]" : "text-neutral-300"}`}>★</button>)}
              </div>
            </fieldset>
            <label className="block text-sm font-semibold" htmlFor={`review-comment-${productId}`}>
              <span>Nhận xét</span>
              <textarea disabled={createReview.isPending}
                id={`review-comment-${productId}`}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                rows={4}
                maxLength={2000}
                placeholder="Chất liệu, phom dáng hoặc trải nghiệm của bạn…"
                className="mt-2 w-full resize-y rounded-lg border border-neutral-300 p-3 font-normal outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
                required
              />
              <span className="mt-1 block text-right text-xs font-normal text-neutral-500">{comment.length}/2000</span>
            </label>
            <div className="space-y-3">
              <label className="block text-sm font-semibold">
                Ảnh đánh giá ({photos.length}/5)
                <input type="file" accept="image/jpeg,image/png" multiple disabled={createReview.isPending || photos.length >= 5}
                  className="mt-2 block w-full text-xs text-neutral-500 file:mr-3 file:rounded-bl-xl file:rounded-tr-xl file:border file:border-neutral-300 file:bg-white file:px-4 file:py-3 file:font-semibold file:text-neutral-900 disabled:opacity-50"
                  onChange={event => { addPhotos(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
              </label>
              <p className="text-xs text-neutral-500">JPG hoặc PNG, tối đa 5 MB mỗi ảnh.</p>
              <div className="flex flex-wrap gap-3">
                {photos.map((file, index) => <ReviewPhoto key={file.name + index} file={file} disabled={createReview.isPending}
                  remove={() => { setPhotos(photos.filter(photo => photo !== file)); setFormMessage(""); }} />)}
              </div>
            </div>
            {formMessage && <p className="text-sm text-[#b31f29]" role="alert">{formMessage}</p>}
            {submission && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800" role="status">Đánh giá đã gửi và đang chờ kiểm duyệt.</p>}
            <button type="submit" disabled={createReview.isPending} className="min-h-11 rounded-bl-[16px] rounded-tr-[16px] bg-neutral-900 px-5 text-sm font-semibold text-white transition hover:bg-[#8f1d38] disabled:cursor-wait disabled:opacity-60">
              {createReview.isPending ? "Đang gửi…" : "Gửi đánh giá"}
            </button>
          </form>
        </div>
      )}
      {!authenticatedCustomer && (
        <div className="flex flex-col gap-2.5 rounded-lg bg-[#f6f6f6] px-4 py-3 text-[13px] leading-[1.6] text-neutral-600 @min-[600px]:flex-row @min-[600px]:items-center @min-[600px]:justify-between @min-[600px]:gap-[18px]">
          <p>Đăng nhập và mua sản phẩm để gửi đánh giá.</p>
          <Link
            to="/account"
            className="shrink-0 rounded-tr-[20px] rounded-bl-[20px] bg-[#292929] px-4 py-2.5 text-center font-bold text-white inset-ring inset-ring-[#292929] transition-colors duration-180 hover:bg-white hover:text-neutral-900 focus-visible:bg-white focus-visible:text-neutral-900"
          >
            Đăng nhập để đánh giá
          </Link>
        </div>
      )}

      <div>
        <h3 className="text-base font-bold text-neutral-900">Nhận xét từ khách hàng</h3>
        {reviewQuery.isLoading ? <p className="py-5 text-sm text-neutral-500" role="status">Đang tải đánh giá…</p> : reviewQuery.isError ? (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
            Chưa thể tải đánh giá. <button type="button" onClick={() => void reviewQuery.refetch()} className="font-semibold underline underline-offset-4">Thử lại</button>
          </div>
        ) : reviewQuery.data?.items.length ? (
          <ul className="mt-3 divide-y divide-neutral-200">
            {reviewQuery.data.items.map((review) => <li key={review.id} className="py-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><RatingStars rating={review.rating} label={`${review.rating} trên 5 sao`} /><span className="text-xs text-neutral-500">Đánh giá đã xác thực</span></div>
              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-neutral-700">{review.comment}</p>
              {review.images.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{review.images.map((image) => <img key={image.fileId} src={resolveAssetUrl(image.url)} alt="Ảnh khách hàng gửi cùng đánh giá" loading="lazy" className="size-20 rounded-lg border border-neutral-200 object-cover" />)}</div>}
            </li>)}
          </ul>
        ) : <p className="mt-3 rounded-lg border border-dashed border-neutral-300 px-4 py-7 text-center text-sm text-neutral-500">Sản phẩm chưa có đánh giá công khai.</p>}
        <AccountPagination label="Phân trang đánh giá" pagination={reviewQuery.data?.pagination} onChange={setPage} />
      </div>
    </section>
  );
}
