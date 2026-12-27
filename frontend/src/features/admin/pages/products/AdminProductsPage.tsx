import { getAdminErrorMessage } from "../../api/shared/adminError";
import { AdminToast } from "../../components/shared/AdminToast";
import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { deleteAdminProduct, setAdminProductVisibility, fetchAdminProducts } from "../../api/products/products.api";
import type { AdminProductListItem, ProductStatus } from "../../types/products/products.types";
import { fetchAdminCategories } from "../../api/products/categories.api";
import { productCodes } from "../../lib/productCodes";
import { AdminSelect, type AdminSelectOption } from "../../components/shared/AdminSelect";

type StockFilter = "" | "IN_STOCK" | "OUT_OF_STOCK";
type StatusFilter = "" | ProductStatus;

const PAGE_SIZE = 10;

const STATUS_FILTER_OPTIONS: AdminSelectOption<StatusFilter>[] = [
  { value: "", label: "Tất cả" },
  { value: "ACTIVE", label: "Đang kinh doanh" },
  { value: "HIDDEN", label: "Đang ẩn" },
  { value: "DISCONTINUED", label: "Ngừng kinh doanh" },
];

const STOCK_FILTER_OPTIONS: AdminSelectOption<StockFilter>[] = [
  { value: "", label: "Tất cả" },
  { value: "IN_STOCK", label: "Còn hàng" },
  { value: "OUT_OF_STOCK", label: "Hết hàng" },
];

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m16 16 4 4" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 19h14" />
    </svg>
  );
}

function statusLabel(status: ProductStatus): string {
  if (status === "ACTIVE") return "Đang kinh doanh";
  if (status === "HIDDEN") return "Đang ẩn";
  return "Ngừng kinh doanh";
}

function csvCell(value: string | number): string {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export function AdminProductsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [stock, setStock] = useState<StockFilter>("");
  const [hidingId, setHidingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const categoriesQuery = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: fetchAdminCategories,
  });
  const categoryUnavailable =
    categoryId !== "" &&
    categoriesQuery.data !== undefined &&
    !categoriesQuery.data.some(
      (category) => category.id === categoryId && category.isVisible,
    );
  if (categoryUnavailable) {
    setCategoryId("");
    setPage(1);
  }
  const productsQuery = useQuery({
    enabled: !categoryUnavailable,
    queryKey: ["admin", "products", page, search, categoryId, status, stock],
    refetchInterval: 30_000,
    queryFn: () =>
      fetchAdminProducts({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        categoryId: categoryId || undefined,
        status: status || undefined,
        stock: stock || undefined,
      }),
  });

  const data = productsQuery.data;
  const totalPages = Math.max(
    1,
    Math.ceil((data?.pagination.total ?? 0) / PAGE_SIZE),
  );
  if (data && page > totalPages) setPage(totalPages);
  const visiblePages = useMemo(() => {
    const start = Math.max(1, Math.min(page - 1, totalPages - 2));
    return Array.from(
      { length: Math.min(3, totalPages) },
      (_, index) => start + index,
    );
  }, [page, totalPages]);

  function applyFilters(event?: FormEvent) {
    event?.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  }

  function clearFilters() {
    setSearchDraft("");
    setSearch("");
    setCategoryId("");
    setStatus("");
    setStock("");
    setPage(1);
  }

  function exportCurrentPage() {
    const items = data?.items ?? [];
    if (!items.length) return;
    const rows = [
      [
        "Tên sản phẩm",
        "Mã sản phẩm",
        "Danh mục",
        "Giá bán",
        "Tồn kho",
        "Size",
        "Trạng thái",
      ],
      ...items.map((product) => [
        product.name,
        productCodes(product).join(", "),
        product.categoryName,
        product.price,
        product.inventoryTotal,
        product.sizes.join(", "),
        statusLabel(product.status),
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `san-pham-trang-${page}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleHide(product: AdminProductListItem) {
    setError("");
    setNotice("");
    setHidingId(product.id);
    try {
      const visible = product.status === "HIDDEN";
      await setAdminProductVisibility(product.id, product.version, visible);
      setNotice(visible ? "Hiện sản phẩm thành công" : "Ẩn sản phẩm thành công");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
        queryClient.invalidateQueries({ queryKey: ["home"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
      ]);
    } catch (hideError) {
      setError(getAdminErrorMessage(hideError));
    } finally {
      setHidingId(null);
    }
  }

  async function handleDelete(product: AdminProductListItem) {
    if (
      !window.confirm(
        `Xóa vĩnh viễn sản phẩm “${product.name}”, toàn bộ biến thể, tồn kho và ảnh liên kết? Thao tác này không thể hoàn tác.`,
      )
    )
      return;
    setError("");
    setDeletingId(product.id);
    try {
      await deleteAdminProduct(product.id, product.version);
      setNotice("Xóa sản phẩm thành công");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
        queryClient.invalidateQueries({ queryKey: ["home"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
      ]);
    } catch (deleteError) {
      setError(getAdminErrorMessage(deleteError));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="admin-page admin-products-page">
      <div className="admin-breadcrumb">
        For Her / Sản phẩm & kho / Danh sách sản phẩm
      </div>
      <div className="admin-products-heading">
        <div>
          <h1>Danh sách sản phẩm</h1>
          <p>
            Quản lý thông tin, giá bán, tồn kho và trạng thái của toàn bộ sản
            phẩm.
          </p>
        </div>
        <div className="admin-products-heading-actions">
          <button
            type="button"
            className="admin-products-add"
            onClick={() => navigate("/admin/products/new")}
          >
            + Thêm sản phẩm
          </button>
          <button
            type="button"
            className="admin-products-export"
            onClick={exportCurrentPage}
            disabled={!data?.items.length}
          >
            <DownloadIcon /> Xuất Excel
          </button>
        </div>
      </div>

      {error ? <AdminToast type="error" title={error} onClose={() => setError("")} />
        : notice && <AdminToast title={notice} onClose={() => setNotice("")} /> }

      <form className="admin-products-filters" onSubmit={applyFilters}>
        <label className="admin-products-search">
          <SearchIcon />
          <input
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            placeholder="Tìm tên sản phẩm, mã sản phẩm hoặc SKU..."
          />
        </label>
        <div className="admin-products-filter-field">
          <span>Danh mục</span>
          <AdminSelect
            id="admin-products-category"
            value={categoryId}
            ariaLabel="Lọc theo danh mục"
            options={[
              { value: "", label: "Tất cả" },
              ...(categoriesQuery.data?.filter(category => category.isVisible).map((category) => ({
                value: category.id,
                label: category.name,
              })) ?? []),
            ]}
            onChange={(value) => {
              setCategoryId(value);
              setPage(1);
            }}
          />
        </div>
        <div className="admin-products-filter-field">
          <span>Trạng thái</span>
          <AdminSelect
            id="admin-products-status"
            value={status}
            ariaLabel="Lọc theo trạng thái"
            options={STATUS_FILTER_OPTIONS}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
        </div>
        <div className="admin-products-filter-field">
          <span>Kho</span>
          <AdminSelect
            id="admin-products-stock"
            value={stock}
            ariaLabel="Lọc theo tồn kho"
            options={STOCK_FILTER_OPTIONS}
            onChange={(value) => {
              setStock(value);
              setPage(1);
            }}
          />
        </div>
        <button type="submit" className="admin-products-filter-button">
          Lọc
        </button>
        <button
          type="button"
          className="admin-products-clear-button"
          onClick={clearFilters}
        >
          Xóa bộ lọc
        </button>
      </form>

      <div className="admin-products-table-card">
        <div className="admin-products-title-row">
          <h2>Bảng dữ liệu sản phẩm</h2>
          <span>Tất cả ({data?.pagination.total ?? 0})</span>
        </div>
        <div className="admin-products-table-scroll">
          <table>
            <colgroup>
              <col style={{ width: "70px" }} />
              <col style={{ width: "auto" }} />
              <col style={{ width: "12%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "8%" }} />
              <col style={{ width: "168px" }} />
              <col style={{ width: "210px" }} />
            </colgroup>
            <thead>
              <tr>
                <th>Ảnh</th>
                <th>Tên sản phẩm</th>
                <th>Mã sản phẩm</th>
                <th>Danh mục</th>
                <th>Giá bán</th>
                <th>Tồn kho</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {productsQuery.isLoading ? (
                <tr>
                  <td colSpan={8} className="admin-products-empty">
                    Đang tải sản phẩm...
                  </td>
                </tr>
              ) : data?.items.length ? (
                data.items.map((product) => (
                  <tr key={product.id}>
                    <td data-thumbnail="">
                      <div className="admin-products-thumbnail">
                        {product.images[0] ? (
                          <img
                            src={resolveAssetUrl(product.images[0].url)}
                            alt=""
                          />
                        ) : (
                          <span>—</span>
                        )}
                      </div>
                    </td>
                    <td data-title="">
                      <div className="admin-products-name">
                        <strong>{product.name}</strong>
                        <div>
                          {product.isNew && <span className="is-new">New</span>}
                          {product.isBestSeller && (
                            <span className="is-best-seller">Best Seller</span>
                          )}
                          {product.discountPercent > 0 && (
                            <span className="is-sale">
                              -{product.discountPercent}%
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td data-label="Mã sản phẩm">
                      <div className="admin-products-codes">
                        {productCodes(product).map(code => (
                          <strong key={code}>{code}</strong>
                        ))}
                      </div>
                    </td>
                    <td data-label="Danh mục">{product.categoryName}</td>
                    <td data-label="Giá bán">{formatCurrency(product.price)}</td>
                    <td data-label="Tồn kho">
                      <div className="admin-products-stock">
                        <strong>{product.inventoryTotal}</strong>
                      </div>
                    </td>
                    <td data-label="Trạng thái">
                      <span
                        className={`admin-products-status admin-products-status--${product.status.toLowerCase()}`}
                      >
                        <i />
                        {statusLabel(product.status)}
                      </span>
                    </td>
                    <td data-actions="">
                      <div className="admin-products-row-actions">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/admin/products/${product.id}/edit`)
                          }
                        >
                          Sửa
                        </button>
                        <button type="button"
                          disabled={hidingId === product.id || deletingId === product.id}
                          onClick={() => void handleHide(product)}>
                          {hidingId === product.id
                            ? (product.status === "HIDDEN" ? "Đang hiện" : "Đang ẩn")
                            : (product.status === "HIDDEN" ? "Hiện" : "Ẩn")}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === product.id || hidingId === product.id}
                          onClick={() => void handleDelete(product)}
                        >
                          {deletingId === product.id ? "Đang xóa" : "Xóa"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="admin-products-empty">
                    Không tìm thấy sản phẩm phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="admin-products-table-footer">
          <span>
            Hiển thị {data?.items.length ?? 0} trong tổng số{" "}
            {data?.pagination.total ?? 0} sản phẩm
          </span>
          {totalPages > 1 && (
            <div className="admin-products-pagination">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                ‹
              </button>
              {visiblePages.map((pageNumber) => (
                <button
                  type="button"
                  key={pageNumber}
                  className={pageNumber === page ? "is-active" : ""}
                  onClick={() => setPage(pageNumber)}
                >
                  {pageNumber}
                </button>
              ))}
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                ›
              </button>
            </div>
          )}
        </footer>
      </div>
    </section>
  );
}
