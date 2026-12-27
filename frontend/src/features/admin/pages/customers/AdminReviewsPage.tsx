import { getAdminErrorMessage } from "../../api/shared/adminError";
import { useEffect, useRef, useState } from "react";
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { AdminSelect } from "../../components/shared/AdminSelect";
import { AdminToast } from "../../components/shared/AdminToast";
import { AccountDialog } from "../../components/shared/AccountDialog";
import { fetchAdminReviews, fetchAdminReview, moderateReview, deleteReview } from "../../api/customers/reviews.api";
import type { ReviewStatus } from "../../types/customers/reviews.types";
const labels: Record<ReviewStatus, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  HIDDEN: "Đã ẩn",
};
const date = (value: string) =>
  new Date(value).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
function Badge({ status }: { status: ReviewStatus }) {
  return (
    <span className={`review-badge review-badge--${status.toLowerCase()}`}>
      <i aria-hidden="true" />
      {labels[status]}
    </span>
  );
}
function Stars({ rating }: { rating: number }) {
  return (
    <span className="review-rating" aria-label={`${rating} trên 5 sao`}>
      <span aria-hidden="true">
        {"★".repeat(rating)}
        <span className="review-stars-empty">{"★".repeat(5 - rating)}</span>
      </span>
      <strong>{rating}/5</strong>
    </span>
  );
}
export function AdminReviewsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [notice, setNotice] = useState<string>(location.state?.notice ?? "");
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") ?? "");
  const page = Math.max(1, Number(params.get("page")) || 1);
  const status = (
    ["PENDING", "APPROVED", "HIDDEN"].includes(params.get("status") ?? "")
      ? params.get("status")
      : ""
  ) as ReviewStatus | "";
  const rating = /^[1-5]$/.test(params.get("rating") ?? "")
    ? params.get("rating")!
    : "";
  function filter(key: string, value: string) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      next.delete("page");
      return next;
    });
  }
  useEffect(() => {
    const timer = setTimeout(() => {
      if ((params.get("q") ?? "") !== search.trim())
        setParams(
          (current) => {
            const next = new URLSearchParams(current);
            if (search.trim()) next.set("q", search.trim());
            else next.delete("q");
            next.delete("page");
            return next;
          },
          { replace: true },
        );
    }, 300);
    return () => clearTimeout(timer);
  }, [search, params, setParams]);
  const list = useQuery({
    queryKey: [
      "admin",
      "reviews",
      "list",
      params.toString(),
      page,
      status,
      rating,
    ],
    queryFn: () =>
      fetchAdminReviews({
        page,
        limit: 10,
        q: params.get("q") || undefined,
        status: status || undefined,
        rating: rating || undefined,
      }),
    placeholderData: keepPreviousData,
  });
  const total = list.data?.pagination.total ?? 0;
  return (
    <section className="admin-page admin-accounts-page admin-reviews-page">
      <div className="admin-breadcrumb">For Her / Khách hàng</div>
      <header className="accounts-heading">
        <div>
          <h1>Quản lý đánh giá</h1>
          <p>
            Xem phản hồi của khách hàng và kiểm duyệt trước khi hiển thị công
            khai.
          </p>
        </div>
        <span className="reviews-total">
          <strong>{total.toLocaleString("vi-VN")}</strong> đánh giá
        </span>
      </header>
      {notice && <AdminToast title={notice} onClose={() => setNotice("")} />}
      <div className="reviews-workspace">
        <div className="reviews-filters">
          <label className="accounts-search">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <circle cx="10.5" cy="10.5" r="7.5" />
              <path d="m16 16 5 5" />
            </svg>
            <input
              type="search"
              maxLength={100}
              aria-label="Tìm đánh giá"
              placeholder="Tìm khách hàng, sản phẩm, SKU hoặc mã đơn..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <AdminSelect
            id="reviews-status"
            ariaLabel="Lọc trạng thái đánh giá"
            value={status}
            options={[
              { value: "", label: "Tất cả trạng thái" },
              ...Object.entries(labels).map(([value, label]) => ({ value, label })),
            ]}
            onChange={(value) => filter("status", value)}
          />
          <AdminSelect
            id="reviews-rating"
            ariaLabel="Lọc số sao"
            value={rating}
            options={[
              { value: "", label: "Tất cả số sao" },
              ...[5, 4, 3, 2, 1].map((value) => ({
                value: String(value),
                label: `${value} sao`,
              })),
            ]}
            onChange={(value) => filter("rating", value)}
          />
          {(search || rating || status) && (
            <button
              className="reviews-reset"
              onClick={() => {
                setSearch("");
                setParams({});
              }}
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
        <div className="reviews-table-scroll" aria-busy={list.isFetching}>
          <table className="reviews-table">
            <thead>
              <tr>
                <th>Khách hàng / Ngày gửi</th>
                <th>Sản phẩm / Đơn hàng</th>
                <th>Đánh giá</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {list.isPending ? (
                <tr>
                  <td colSpan={5} className="accounts-state" role="status">
                    Đang tải đánh giá...
                  </td>
                </tr>
              ) : list.isError ? (
                <tr>
                  <td colSpan={5} className="accounts-state" role="alert">
                    <p>{getAdminErrorMessage(list.error)}</p>
                    <button onClick={() => void list.refetch()}>Thử lại</button>
                  </td>
                </tr>
              ) : !list.data.items.length ? (
                <tr>
                  <td colSpan={5}>
                    <div className="reviews-empty">
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        aria-hidden="true"
                      >
                        <path d="M4 4h16v12H9l-5 4V4Z" />
                        <path d="M8 8h8M8 12h5" />
                      </svg>
                      <strong>
                        {search || rating || status
                          ? "Không tìm thấy đánh giá phù hợp"
                          : "Chưa có đánh giá"}
                      </strong>
                      <p>
                        Đánh giá của khách hàng sẽ xuất hiện tại đây để kiểm
                        duyệt.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                list.data.items.map((review) => (
                  <tr key={review.id}>
                    <td data-label="Khách hàng / Ngày gửi">
                      <strong>{review.customerName}</strong>
                      <small>{date(review.createdAt)}</small>
                    </td>
                    <td data-label="Sản phẩm / Đơn hàng">
                      <strong>{review.productName}</strong>
                      <small>
                        {review.colorName} / {review.sizeCode}
                      </small>
                      <small>
                        {review.orderCode} / {review.sku}
                      </small>
                    </td>
                    <td data-label="Đánh giá">
                      <Stars rating={review.rating} />
                      <p className="review-comment-preview">
                        {review.comment || "Không có nội dung bằng chữ."}
                      </p>
                      {review.images.length > 0 && (
                        <small>{review.images.length} ảnh đính kèm</small>
                      )}
                    </td>
                    <td data-label="Trạng thái">
                      <Badge status={review.status} />
                    </td>
                    <td data-actions="">
                      <button
                        className="review-detail-button"
                        onClick={() =>
                          navigate(
                            `/admin/reviews/${review.id}?${params.toString()}`,
                          )
                        }
                      >
                        {review.status === "PENDING"
                          ? "Kiểm duyệt"
                          : "Chi tiết"}
                        <span aria-hidden="true"> →</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <footer className="accounts-footer">
        <span>
          {total
            ? `Hiển thị ${(page - 1) * 10 + 1}–${Math.min(page * 10, total)} / ${total} đánh giá`
            : "0 đánh giá"}
        </span>
        {total > 10 && (
          <nav className="accounts-pagination" aria-label="Phân trang đánh giá">
            <button
              disabled={page <= 1 || list.isFetching}
              aria-label="Trang trước"
              onClick={() =>
                setParams((current) => {
                  const next = new URLSearchParams(current);
                  next.set("page", String(page - 1));
                  return next;
                })
              }
            >
              ‹
            </button>
            <span aria-current="page">{page}</span>
            <button
              disabled={page * 10 >= total || list.isFetching}
              aria-label="Trang sau"
              onClick={() =>
                setParams((current) => {
                  const next = new URLSearchParams(current);
                  next.set("page", String(page + 1));
                  return next;
                })
              }
            >
              ›
            </button>
          </nav>
        )}
      </footer>
    </section>
  );
}
export function AdminReviewDetailPage() {
  const { reviewId = "" } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const detail = useQuery({
    queryKey: ["admin", "reviews", "detail", reviewId],
    queryFn: () => fetchAdminReview(reviewId),
    staleTime: 0,
  });
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [image, setImage] = useState<{ url: string; index: number } | null>(
    null,
  );
  const intent = useRef({ payload: "", key: "" });
  const review = detail.data;
  const back = () =>
    navigate(`/admin/reviews${params.size ? `?${params}` : ""}`);
  async function submit(action: "APPROVE" | "HIDE" | "DELETE") {
    if (!review || busy) return;
    if (!reason.trim()) {
      setError("Vui lòng nhập lý do kiểm duyệt.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (action === "DELETE") {
        await deleteReview(review, reason.trim());
        setConfirmDelete(false);
        await client.invalidateQueries({ queryKey: ["admin", "reviews"] });
        navigate(`/admin/reviews${params.size ? `?${params}` : ""}`, {
          state: { notice: "Xóa đánh giá thành công" },
        });
        return;
      }
      const payload = JSON.stringify({
        id: review.id,
        version: review.version,
        action,
        reason: reason.trim(),
      });
      if (intent.current.payload !== payload)
        intent.current = { payload, key: crypto.randomUUID() };
      const updated = await moderateReview(
        review,
        action,
        reason.trim(),
        intent.current.key,
      );
      client.setQueryData(["admin", "reviews", "detail", reviewId], updated);
      setReason("");
      setNotice(
        action === "APPROVE"
          ? "Duyệt hiển thị đánh giá thành công"
          : "Ẩn đánh giá thành công",
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin", "reviews", "list"] }),
        client.invalidateQueries({ queryKey: ["product-reviews"] }),
        client.invalidateQueries({ queryKey: ["products"] }),
      ]);
    } catch (e) {
      setError(getAdminErrorMessage(e));
      setConfirmDelete(false);
      await detail.refetch();
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="admin-page admin-accounts-page account-detail-page admin-reviews-page">
      <div className="admin-breadcrumb">For Her / Khách hàng / Đánh giá</div>
      <header className="accounts-heading">
        <div>
          <h1>Kiểm duyệt đánh giá</h1>
          <p>Đánh giá chỉ hiển thị công khai sau khi được duyệt.</p>
        </div>
        <button className="account-back" disabled={busy} onClick={back}>
          <span aria-hidden="true">←</span> Quay lại
        </button>
      </header>
      {notice && <AdminToast title={notice} onClose={() => setNotice("")} />}
      {detail.isPending ? (
        <p className="accounts-state" role="status">
          Đang tải chi tiết đánh giá...
        </p>
      ) : detail.isError ? (
        <section className="account-section" role="alert">
          <p>{getAdminErrorMessage(detail.error)}</p>
          <button onClick={() => void detail.refetch()}>Thử lại</button>
        </section>
      ) : (
        review && (
          <section className="account-section review-detail-card">
            <header className="account-section-heading">
              <h2>Chi tiết đánh giá</h2>
              <Badge status={review.status} />
            </header>
            <dl className="review-info">
              <div>
                <dt>Khách hàng</dt>
                <dd>{review.customerName}</dd>
              </div>
              <div>
                <dt>Sản phẩm</dt>
                <dd>
                  {review.productName} / {review.colorName} / {review.sizeCode}
                </dd>
              </div>
              <div>
                <dt>Đơn hàng</dt>
                <dd>
                  {review.orderCode}
                  <span
                    className={`review-badge ${review.orderStatus === "DELIVERED" ? "review-badge--approved" : "review-badge--pending"}`}
                  >
                    {(
                      {
                        DELIVERED: "Đã giao hàng",
                        CANCELLED: "Đã hủy",
                        SHIPPING: "Đang giao",
                        CONFIRMED: "Đã xác nhận",
                        PREPARING: "Đang chuẩn bị",
                        AWAITING_CONFIRMATION: "Chờ xác nhận",
                        AWAITING_PAYMENT: "Chờ thanh toán",
                        DELIVERY_UNSUCCESSFUL: "Giao không thành công",
                      } as Record<string, string>
                    )[review.orderStatus] ?? review.orderStatus}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Ngày gửi</dt>
                <dd>{date(review.createdAt)}</dd>
              </div>
              <div>
                <dt>SKU</dt>
                <dd>{review.sku}</dd>
              </div>
              <div>
                <dt>Đánh giá</dt>
                <dd>
                  <Stars rating={review.rating} />
                </dd>
              </div>
            </dl>
            <div className="review-content">
              <h3>Nội dung đánh giá</h3>
              <p>
                {review.comment || "Khách hàng không nhập nội dung bằng chữ."}
              </p>
            </div>
            <div className="review-attachments">
              <h3>Ảnh đính kèm ({review.images.length})</h3>
              {review.images.length ? (
                <>
                  <div className="review-image-grid">
                    {review.images.map((item, index) => (
                      <button
                        key={item.fileId}
                        aria-label={`Xem lớn ảnh đánh giá ${index + 1}`}
                        onClick={() => setImage({ url: item.url, index })}
                      >
                        <img
                          src={resolveAssetUrl(item.url)}
                          alt={`Ảnh đánh giá ${index + 1}`}
                          loading="lazy"
                        />
                      </button>
                    ))}
                  </div>
                  <p>Nhấn vào ảnh để xem lớn.</p>
                </>
              ) : (
                <p>Không có ảnh đính kèm.</p>
              )}
            </div>
            <form
              className="review-moderation"
              onSubmit={(e) => {
                e.preventDefault();
                void submit("APPROVE");
              }}
            >
              <h3>Xử lý đánh giá</h3>
              {review.moderationReason && (
                <p className="review-last-reason">
                  <strong>Lý do gần nhất:</strong> {review.moderationReason}
                </p>
              )}
              <label htmlFor="review-reason">
                Lý do kiểm duyệt <em>*</em>
              </label>
              <textarea
                id="review-reason"
                required
                maxLength={2000}
                rows={3}
                disabled={busy}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Nhập lý do duyệt, ẩn hoặc xóa đánh giá..."
                aria-describedby="review-reason-hint"
              />
              {error && (
                <p className="account-form-error" role="alert">
                  {error}
                </p>
              )}
              <p id="review-reason-hint">
                Lý do được lưu cùng thao tác kiểm duyệt.
              </p>
              <div className="review-moderation-actions">
                <button
                  type="submit"
                  className="is-primary"
                  disabled={busy || review.status === "APPROVED"}
                >
                  {busy ? "Đang xử lý..." : "DUYỆT HIỂN THỊ"}
                </button>
                <button
                  type="button"
                  disabled={busy || review.status === "HIDDEN"}
                  onClick={() => void submit("HIDE")}
                >
                  ẨN ĐÁNH GIÁ
                </button>
                {getAuthAccount()?.role === "ADMIN" && (
                  <button
                    type="button"
                    className="review-delete"
                    disabled={busy}
                    onClick={() => {
                      if (!reason.trim()) {
                        setError("Vui lòng nhập lý do trước khi xóa đánh giá.");
                        return;
                      }
                      setConfirmDelete(true);
                    }}
                  >
                    Xóa đánh giá
                  </button>
                )}
              </div>
              <p>Chỉ đánh giá được duyệt mới xuất hiện trên trang sản phẩm.</p>
            </form>
          </section>
        )
      )}
      {confirmDelete && (
        <AccountDialog
          title="Xóa đánh giá"
          onClose={() => setConfirmDelete(false)}
          busy={busy}
        >
          <div className="account-editor">
            <p>
              Đánh giá sẽ được gỡ khỏi danh sách kiểm duyệt và trang sản phẩm.
            </p>
            <footer>
              <button disabled={busy} onClick={() => setConfirmDelete(false)}>
                Hủy
              </button>
              <button
                className="is-danger-solid"
                disabled={busy}
                onClick={() => void submit("DELETE")}
              >
                {busy ? "Đang xóa..." : "Xóa đánh giá"}
              </button>
            </footer>
          </div>
        </AccountDialog>
      )}
      {image && (
        <AccountDialog
          title={`Ảnh đánh giá ${image.index + 1}`}
          onClose={() => setImage(null)}
        >
          <img
            className="review-full-image"
            src={resolveAssetUrl(image.url)}
            alt={`Ảnh đánh giá ${image.index + 1} phóng lớn`}
          />
        </AccountDialog>
      )}
    </section>
  );
}
