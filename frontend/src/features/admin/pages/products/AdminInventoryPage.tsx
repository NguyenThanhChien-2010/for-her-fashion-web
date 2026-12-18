import { getAdminErrorMessage } from "../../api/shared/adminError";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AdminSelect } from "../../components/shared/AdminSelect";
import { fetchAdminCategories } from "../../api/products/categories.api";
import { AdminToast } from "../../components/shared/AdminToast";
import { fetchProductInventory, fetchInventory, fetchInventoryMovements, type ProductInventoryItem, type InventoryItem, type InventoryQuery, type InventorySyncStatus } from "../../api/products/inventory.api";

const LIMIT = 10;
const syncLabels: Record<InventorySyncStatus, string> = {
  CONFIRMED: "Đã đối chiếu", PENDING: "Chờ đối chiếu", NEEDS_RECONCILIATION: "Cần đối chiếu lại",
};
function displayDate(value: string | null) {
  if (!value) return "Chưa đối chiếu";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(new Date(value));
}
function movementReason(value: string) {
  const [code, ...note] = value.split(":");
  const names: Record<string, string> = {
    KIOTVIET_SYNC: "Đồng bộ KiotViet",
    ADMIN_ADJUST: "Admin điều chỉnh", ORDER_CREATED: "Tạo đơn hàng", ORDER_CANCELLED: "Hủy đơn hàng",
    PAYMENT_EXPIRED: "Hết hạn thanh toán", RETURN_RECEIVED: "Nhận hàng hoàn",
  };
  return `${names[code] ?? code}${note.length ? ":" + note.join(":") : ""}`;
}
function Paging({ page, total, limit, busy, onChange }: {
  page: number; total: number; limit: number; busy: boolean; onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return <nav className="inventory-pagination" aria-label="Phân trang">
    <button type="button" aria-label="Trang trước" disabled={page <= 1 || busy} onClick={() => onChange(page - 1)}>‹</button>
    <span aria-current="page">{page}</span>
    <button type="button" aria-label="Trang sau" disabled={page >= pages || busy} onClick={() => onChange(page + 1)}>›</button>
  </nav>;
}
function InventoryHistory({ item, onClose }: { item: InventoryItem; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const history = useQuery({
    queryKey: ["admin", "inventory", item.variantId, "movements", page],
    queryFn: () => fetchInventoryMovements(item.variantId, page),
    placeholderData: keepPreviousData,
  });
  useEffect(() => {
    const dialog = dialogRef.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog?.showModal();
    return () => { dialog?.close(); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return createPortal(<dialog className="inventory-history-dialog" ref={dialogRef} aria-labelledby="inventory-history-title"
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
    }}>
    <header><div><h2 id="inventory-history-title">Lịch sử tồn kho</h2><p>{item.sku}</p></div>
      <button type="button" className="inventory-history-close" aria-label="Đóng lịch sử tồn kho" onClick={onClose}>×</button>
    </header>
    <p className="inventory-history-product">{item.productName} / {item.colorName} / {item.sizeCode}</p>
    {history.isError ? <div className="inventory-state" role="alert"><p>{getAdminErrorMessage(history.error)}</p>
      <button type="button" onClick={() => void history.refetch()}>Thử lại</button></div>
      : <div className="inventory-table-scroll" aria-busy={history.isFetching}>
        <table className="inventory-history-table"><thead><tr>
          <th scope="col">Thời gian</th><th scope="col">Thay đổi</th><th scope="col">Lý do</th>
        </tr></thead><tbody>
          {history.isPending ? <tr><td colSpan={3} className="inventory-state" role="status">Đang tải lịch sử...</td></tr>
            : !history.data?.items.length ? <tr><td colSpan={3} className="inventory-state">Chưa có biến động tồn kho.</td></tr>
              : history.data.items.map((movement) => <tr key={movement.id}>
                <td data-label="Thời gian">{displayDate(movement.occurredAt)}</td>
                <td data-label="Thay đổi" className={movement.delta < 0 ? "inventory-negative" : "inventory-positive"}>{movement.delta > 0 ? "+" : ""}{movement.delta}</td>
                <td data-label="Lý do">{movementReason(movement.reason)}</td>
              </tr>)}
        </tbody></table>
      </div>}
    <footer><span>{history.data?.pagination.total ?? 0} biến động</span>
      <Paging page={page} total={history.data?.pagination.total ?? 0} limit={10} busy={history.isFetching} onChange={setPage} /></footer>
  </dialog>, document.body);
}
function ProductInventoryDetails({ product, onClose }: { product: ProductInventoryItem; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const [movement, setMovement] = useState<InventoryItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const variants = useQuery({
    queryKey: ["admin", "inventory", "product", product.productId, page],
    queryFn: () => fetchInventory({ productId: product.productId, page, limit: 5 }),
    refetchInterval: 30_000,
    placeholderData: keepPreviousData,
  });
  useEffect(() => {
    const dialog = dialogRef.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog?.showModal();
    return () => { dialog?.close(); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return createPortal(<>
    <dialog ref={dialogRef} className="inventory-history-dialog inventory-product-dialog" aria-labelledby="inventory-product-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}>
      <header><div><h2 id="inventory-product-title">Chi tiết tồn kho / Lịch sử</h2><p>{product.baseCode} / {product.productName}</p></div>
        <button type="button" className="inventory-history-close" aria-label="Đóng chi tiết tồn kho" onClick={onClose}>×</button></header>
      <p className="inventory-history-product">Tổng tồn bán: <strong>{product.availableQuantity}</strong> / {product.pendingEffectCount} thay đổi chờ đối chiếu</p>
      {variants.isError ? <div className="inventory-state" role="alert"><p>{getAdminErrorMessage(variants.error)}</p><button type="button" onClick={() => void variants.refetch()}>Thử lại</button></div>
        : <div className="inventory-table-scroll" aria-busy={variants.isFetching}>
          <table className="inventory-table"><thead><tr><th>SKU biến thể</th><th>Màu / Size</th><th>Tồn bán</th><th>Chờ đối chiếu</th><th>Đối chiếu gần nhất</th><th>Đồng bộ</th><th>Thao tác</th></tr></thead><tbody>
            {variants.isPending ? <tr><td colSpan={7} className="inventory-state">Đang tải biến thể...</td></tr>
              : !variants.data?.items.length ? <tr><td colSpan={7} className="inventory-state">Chưa có biến thể.</td></tr>
                : variants.data.items.map((item) => <tr key={item.variantId}>
                  <td data-label="SKU biến thể"><strong>{item.sku}</strong></td><td data-label="Màu / Size">{item.colorName} / {item.sizeCode}</td>
                  <td data-label="Tồn bán" className={`inventory-quantity${item.availableQuantity === 0 ? " inventory-negative" : ""}`}>{item.availableQuantity}</td>
                  <td data-label="Chờ đối chiếu"><span className={`inventory-badge ${item.pendingEffectCount ? "is-pending" : "is-confirmed"}`}>{item.pendingEffectCount} thay đổi</span></td>
                  <td data-label="Đối chiếu gần nhất">{displayDate(item.lastConfirmedAt)}</td><td data-label="Đồng bộ"><span className={`inventory-badge ${item.syncStatus === "CONFIRMED" ? "is-confirmed" : item.syncStatus === "PENDING" ? "is-pending" : "is-warning"}`}>{syncLabels[item.syncStatus]}</span></td>
                  <td data-actions=""><button type="button" className="inventory-history-button" onClick={() => setMovement(item)}>Xem lịch sử</button></td>
                </tr>)}
          </tbody></table>
        </div>}
      <footer><span>{variants.data?.pagination.total ?? 0} biến thể</span><Paging page={page} total={variants.data?.pagination.total ?? 0} limit={5} busy={variants.isFetching} onChange={setPage} /></footer>
    </dialog>
    {movement && <InventoryHistory key={movement.variantId} item={movement} onClose={() => setMovement(null)} />}
  </>, document.body);
}
export function AdminInventoryPage() {
  const [query, setQuery] = useState<InventoryQuery>({ page: 1, limit: LIMIT });
  const [search, setSearch] = useState("");
  const [dateOpen, setDateOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [dateError, setDateError] = useState("");
  const [selected, setSelected] = useState<ProductInventoryItem | null>(null);
  const datesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery((current) => current.q === (search.trim() || undefined) ? current : { ...current, page: 1, q: search.trim() || undefined });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    if (!dateOpen) return;
    function close(event: PointerEvent) {
      if (!datesRef.current?.contains(event.target as Node)) setDateOpen(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [dateOpen]);
  const categories = useQuery({ queryKey: ["admin", "categories"], queryFn: fetchAdminCategories });
  const inventory = useQuery({
    queryKey: ["admin", "inventory", "products", query], queryFn: () => fetchProductInventory(query), placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
  const total = inventory.data?.pagination.total ?? 0;
  function applyDates(event: FormEvent) {
    event.preventDefault();
    if (from && to && from > to) { setDateError("Ngày kết thúc phải bằng hoặc sau ngày bắt đầu."); return; }
    setQuery((current) => ({ ...current, page: 1, lastConfirmedFrom: from || undefined, lastConfirmedTo: to || undefined }));
    setDateError(""); setDateOpen(false);
  }
  function clearFilters() {
    setSearch(""); setFrom(""); setTo(""); setDateError(""); setDateOpen(false);
    setQuery({ page: 1, limit: LIMIT });
  }
  const filtered = Boolean(search || query.categoryId || query.stockStatus || query.syncStatus || query.lastConfirmedFrom || query.lastConfirmedTo);
  return <section className="admin-page admin-inventory-page">
    <div className="admin-breadcrumb">For Her / Sản phẩm & kho</div>
    <header className="inventory-heading"><h1>Tồn kho theo sản phẩm</h1><p>Theo dõi tồn bán và đối chiếu với KiotViet.</p></header>
    <div className="inventory-controls">
    <label className="inventory-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" /></svg>
      <input type="search" maxLength={255} aria-label="Tìm kiếm theo SKU hoặc tên sản phẩm" placeholder="Tìm kiếm theo SKU hoặc tên sản phẩm..." value={search} onChange={(event) => setSearch(event.target.value)} />
    </label>
    <div className="inventory-toolbar">
      <AdminSelect id="inventory-category" ariaLabel="Lọc theo danh mục" value={query.categoryId ?? ""}
        disabled={!categories.data}
        options={[{ value: "", label: "Tất cả danh mục" }, ...(categories.data ?? []).map(({ id, name }) => ({ value: id, label: name }))]}
        onChange={(value) => setQuery((current) => ({ ...current, categoryId: value || undefined, page: 1 }))} />
      <AdminSelect id="inventory-stock" ariaLabel="Lọc tồn bán" value={query.stockStatus ?? ""}
        options={[{ value: "", label: "Tồn bán: Tất cả" }, { value: "IN_STOCK", label: "Tồn bán: Còn hàng" }, { value: "OUT_OF_STOCK", label: "Tồn bán: Hết hàng" }]}
        onChange={(value) => setQuery((current) => ({ ...current, stockStatus: value || undefined, page: 1 }))} />
      <AdminSelect id="inventory-sync" ariaLabel="Lọc trạng thái đồng bộ" value={query.syncStatus ?? ""}
        options={[{ value: "", label: "Đồng bộ: Tất cả" }, ...Object.entries(syncLabels).map(([value, label]) => ({ value: value as InventorySyncStatus, label }))]}
        onChange={(value) => setQuery((current) => ({ ...current, syncStatus: value || undefined, page: 1 }))} />
      <div className="inventory-date-filter" ref={datesRef} onKeyDown={(event) => { if (event.key === "Escape") setDateOpen(false); }}>
        <button className={`inventory-date-button${query.lastConfirmedFrom || query.lastConfirmedTo ? " is-active" : ""}`} type="button" aria-expanded={dateOpen} aria-controls="inventory-date-panel" onClick={() => setDateOpen((current) => !current)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 2v6M17 2v6M3 11h18" /></svg>Lọc ngày
        </button>
        {dateOpen && <form id="inventory-date-panel" className="inventory-date-panel" onSubmit={applyDates}>
          <strong>Ngày đối chiếu gần nhất</strong><small>Bộ lọc ngày theo UTC.</small>
          <label>Từ ngày<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
          <label>Đến ngày<input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} /></label>
          {dateError && <p role="alert" className="inventory-negative">{dateError}</p>}
          <div><button type="button" onClick={() => { setFrom(""); setTo(""); setDateError(""); setQuery((current) => ({ ...current, page: 1, lastConfirmedFrom: undefined, lastConfirmedTo: undefined })); setDateOpen(false); }}>Xóa ngày</button><button type="submit">Áp dụng</button></div>
        </form>}
      </div>
      {filtered && <button type="button" className="inventory-clear" onClick={clearFilters}>Xóa bộ lọc</button>}
      <span className="inventory-count" role="status">{inventory.isFetching ? "Đang tải..." : `${total} sản phẩm`}</span>
    </div>
    </div>
    {(query.lastConfirmedFrom || query.lastConfirmedTo) && <p className="inventory-date-summary">Ngày đối chiếu (UTC): {query.lastConfirmedFrom ?? "Tất cả"} — {query.lastConfirmedTo ?? "Tất cả"}</p>}
    {categories.isError && <AdminToast type="error" title="Không tải được danh mục" onRetry={() => void categories.refetch()} />}
    {inventory.isError && <AdminToast type="error" title={getAdminErrorMessage(inventory.error)} onRetry={() => void inventory.refetch()} />}
    <div className="inventory-table-card"><div className="inventory-table-scroll" aria-busy={inventory.isFetching}>
      <table className="inventory-table inventory-product-table">
        <colgroup>
          <col style={{ width: "7%" }} />
          <col style={{ width: "29%" }} />
          <col style={{ width: "16%" }} />
          <col style={{ width: "16%" }} />
          <col style={{ width: "16%" }} />
          <col style={{ width: "16%" }} />
        </colgroup>
        <thead><tr>
        <th scope="col">Ảnh</th><th scope="col">Sản phẩm / SKU gốc</th><th scope="col">Tồn bán</th><th scope="col">Chờ đối chiếu</th><th scope="col">Đồng bộ</th><th scope="col">Thao tác</th>
      </tr></thead><tbody>
        {inventory.isPending ? <tr><td colSpan={6} className="inventory-state" role="status">Đang tải tồn kho...</td></tr>
          : inventory.isError ? <tr><td colSpan={6} className="inventory-state"><p>Không thể tải dữ liệu tồn kho.</p><button type="button" onClick={() => void inventory.refetch()}>Thử lại</button></td></tr>
            : !inventory.data?.items.length ? <tr><td colSpan={6} className="inventory-state">{filtered ? "Không tìm thấy sản phẩm phù hợp với bộ lọc." : "Chưa có dữ liệu tồn kho."}</td></tr>
              : inventory.data.items.map((item) => <tr key={item.productId}>
                <td data-thumbnail=""><div className="inventory-product-image">{item.imageUrl ? <img src={resolveAssetUrl(item.imageUrl)} alt={item.productName} loading="lazy" /> : <span>Chưa có ảnh</span>}</div></td>
                <td data-title=""><div className="inventory-product-name"><strong>{item.productName}</strong><small>{item.baseCode}</small></div></td>
                <td data-label="Tồn bán" className={item.availableQuantity === 0 ? "inventory-negative inventory-quantity" : "inventory-quantity"}>{item.availableQuantity}</td>
                <td data-label="Chờ đối chiếu"><span className={`inventory-badge ${item.pendingEffectCount ? "is-pending" : "is-confirmed"}`}>{item.pendingEffectCount} thay đổi</span></td>
                <td data-label="Đồng bộ"><span className={`inventory-badge ${item.syncStatus === "CONFIRMED" ? "is-confirmed" : item.syncStatus === "PENDING" ? "is-pending" : "is-warning"}`}>{syncLabels[item.syncStatus] ?? item.syncStatus}</span></td>
                <td data-actions=""><button type="button" className="inventory-history-button" onClick={() => setSelected(item)}>Xem chi tiết</button></td>
              </tr>)}
      </tbody></table>
    </div></div>
    <footer className="inventory-footer"><span>{total ? `Hiển thị ${(query.page - 1) * LIMIT + 1}–${Math.min(query.page * LIMIT, total)} / ${total} sản phẩm` : "Hiển thị 0 / 0 sản phẩm"}</span>
      <Paging page={query.page} total={total} limit={LIMIT} busy={inventory.isFetching} onChange={(page) => setQuery((current) => ({ ...current, page }))} />
    </footer>
    {selected && <ProductInventoryDetails key={selected.productId}
      product={inventory.data?.items.find(item => item.productId === selected.productId) ?? selected}
      onClose={() => setSelected(null)} />}
  </section>;
}
