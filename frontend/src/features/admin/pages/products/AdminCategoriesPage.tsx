import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { createAdminCategory, deleteAdminCategory, fetchAdminCategories, getCategoryAdminErrorMessage, updateAdminCategory } from "../../api/products/categories.api";
import type { AdminCategory, CategoryRow, CategoryInput } from "../../types/products/categories.types";
import { AdminSelect, type AdminSelectOption } from "../../components/shared/AdminSelect";

type VisibilityFilter = "ALL" | "VISIBLE" | "HIDDEN";

const VISIBILITY_OPTIONS: AdminSelectOption<VisibilityFilter>[] = [
  { value: "ALL", label: "Tất cả trạng thái" },
  { value: "VISIBLE", label: "Đang hiển thị" },
  { value: "HIDDEN", label: "Đang ẩn" },
];

const EMPTY_CATEGORIES: CategoryRow[] = [];
const PAGE_SIZE = 10;
const columns = [
  ["name", "Danh mục (tên & slug)"],
  ["parentId", "Danh mục cha"],
  ["isVisible", "Trạng thái"],
  ["productCount", "Số sản phẩm"],
] as const;
type SortKey = (typeof columns)[number][0] | "sortOrder";

function exportCategories(rows: CategoryRow[], byId: Map<string, CategoryRow>) {
  const lines = [
    ["Danh mục", "Slug", "Danh mục cha", "Trạng thái", "Số sản phẩm", "Thứ tự"],
    ...rows.map((row) => [
      row.name,
      row.slug,
      byId.get(row.parentId ?? "")?.name ?? "",
      row.isVisible ? "Đang hiển thị" : "Đang ẩn",
      String(row.productCount),
      String(row.sortOrder),
    ]),
  ];
  const csv = lines
    .map((line) =>
      line
        .map((value) => {
          const safe = /^[\s]*[=+@-]/.test(value) ? "'" + value : value;
          return '"' + safe.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  link.download = "danh-muc.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="m16 16 4 4" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

interface CategoryFormModalProps {
  category: CategoryRow | null;
  categories: CategoryRow[];
  isSaving: boolean;
  error: string;
  onClose: () => void;
  onSave: (input: CategoryInput) => Promise<void>;
}

function CategoryFormModal({
  category,
  categories,
  isSaving,
  error,
  onClose,
  onSave,
}: CategoryFormModalProps) {
  const [order, setOrder] = useState(() => String(category?.sortOrder ?? Math.min(2147483647, Math.max(0, ...categories.map((item) => item.sortOrder ?? 0)) + 1)));
  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [parentId, setParentId] = useState(category?.parentId ?? "");
  const [isVisible, setIsVisible] = useState(category?.isVisible ?? true);
  const [isSlugEdited, setIsSlugEdited] = useState(Boolean(category));
  const [validationError, setValidationError] = useState("");

  const parentOptions: AdminSelectOption<string>[] = [
    { value: "", label: "Không có danh mục cha" },
    ...categories
      .filter((item) => item.id !== category?.id)
      .map((item) => ({ value: item.id, label: item.name })),
  ];

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const normalizedName = name.trim();
    const normalizedSlug = slug.trim();
    if (!normalizedName || !normalizedSlug) {
      setValidationError("Vui lòng nhập đầy đủ tên và slug danh mục.");
      return;
    }
    setValidationError("");
    await onSave({
      sortOrder: Number(order),
      name: normalizedName,
      slug: normalizedSlug,
      parentId: parentId || null,
      isVisible,
    });
  }

  return (
    <div
      className="admin-category-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) onClose();
      }}
    >
      <section
        className="admin-category-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-category-modal-title"
        onKeyDown={(event) => {
          if (event.key === "Escape" && !isSaving) onClose();
        }}
      >
        <header>
          <div>
            <h2 id="admin-category-modal-title">
              {category ? "Sửa danh mục" : "Thêm danh mục"}
            </h2>
            <p>Dữ liệu được lưu trực tiếp vào hệ thống.</p>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            disabled={isSaving}
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          {(validationError || error) && (
            <div className="admin-category-form-error" role="alert">
              {validationError || error}
            </div>
          )}

          <label className={`admin-category-form-field admin-category-floating-field${name ? " has-value" : ""}`}>
            <span>Tên danh mục<span className="admin-category-required-mark" aria-hidden="true"> *</span></span>
            <input
              value={name}
              maxLength={150}
              placeholder=" "
              onChange={(event) => {
                const nextName = event.target.value;
                setName(nextName);
                if (!isSlugEdited) setSlug(slugify(nextName));
              }}
            />
          </label>

          <label className={`admin-category-form-field admin-category-floating-field${slug ? " has-value" : ""}`}>
            <span>Slug<span className="admin-category-required-mark" aria-hidden="true"> *</span></span>
            <input
              value={slug}
              maxLength={191}
              placeholder=" "
              onChange={(event) => {
                setSlug(slugify(event.target.value));
                setIsSlugEdited(true);
              }}
            />
          </label>

          <div className="admin-category-form-row">
          <div className="admin-category-form-field">
            <span>Danh mục cha</span>
            <AdminSelect
              id="admin-category-parent"
              value={parentId}
              options={parentOptions}
              ariaLabel="Chọn danh mục cha"
              onChange={setParentId}
            />
          </div>

          <label className="admin-category-form-field">
            <span>Thứ tự hiển thị</span>
            <input
              type="number"
              required
              min={0}
              max={2147483647}
              value={order}
              onChange={(event) => setOrder(event.target.value)}
            />
          </label>
          </div>
          <label className="admin-category-visibility-field">
            <input
              type="checkbox"
              checked={isVisible}
              onChange={(event) => setIsVisible(event.target.checked)}
            />
            <span>
              <strong>Hiển thị trên cửa hàng</strong>
              <small>Có thể thay đổi trạng thái sau khi lưu.</small>
            </span>
          </label>

          <footer>
            <button
              type="button"
              className="admin-category-cancel-button"
              disabled={isSaving}
              onClick={onClose}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="admin-category-save-button"
              disabled={isSaving}
            >
              {isSaving
                ? "Đang lưu..."
                : category
                  ? "Lưu thay đổi"
                  : "Thêm danh mục"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

export function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const account = getAuthAccount();
  const [search, setSearch] = useState("");
  const [visibility, setVisibility] = useState<VisibilityFilter>("ALL");
  const [parentFilter, setParentFilter] = useState("ALL");
  const [formCategory, setFormCategory] = useState<CategoryRow | null>();
  const [isSaving, setIsSaving] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [notification, setNotification] = useState<{ message: string; id: number } | null>(null);
  function setMessage(message: string) {
    setNotification(current => ({ message, id: (current?.id ?? 0) + 1 }));
  }
  useEffect(() => {
    if (!notification) return;
    const timer = window.setTimeout(() => setNotification(null), 2500);
    return () => window.clearTimeout(timer);
  }, [notification]);

  const [sort, setSort] = useState<{ key: SortKey; ascending: boolean }>({
    key: "sortOrder",
    ascending: true,
  });
  const [page, setPage] = useState(1);

  function sortBy(key: SortKey) {
    setSort({ key, ascending: sort.key !== key || !sort.ascending });
    setPage(1);
  }

  const categoriesQuery = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: fetchAdminCategories,
  });
  const categories = categoriesQuery.data ?? EMPTY_CATEGORIES;
  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );

  const orderedCategories = useMemo(() => {
    const result: CategoryRow[] = [];
    const groups = new Map<string | null, CategoryRow[]>();
    for (const item of categories) {
      const group = groups.get(item.parentId) ?? [];
      group.push(item);
      groups.set(item.parentId, group);
    }
    const collator = new Intl.Collator("vi", { numeric: true });
    function value(row: CategoryRow) {
      return String(row[sort.key]);
    }
    const visited = new Set<string>();
    const visit = (parentId: string | null) => {
      groups
        .get(parentId)
        ?.sort(
          (a, b) =>
            (sort.ascending ? 1 : -1) *
            (collator.compare(value(a), value(b)) ||
              (sort.key === "sortOrder" ? Number(a.id) - Number(b.id) : 0)),
        )
        .forEach((category) => {
          if (visited.has(category.id)) return;
          visited.add(category.id);
          result.push(category);
          visit(category.id);
        });
    };
    if (sort.key === "parentId") {
      const parentName = (row: CategoryRow) =>
        categoryById.get(row.parentId ?? "")?.name ?? "";
      return [...categories].sort(
        (a, b) =>
          (sort.ascending ? 1 : -1) *
          collator.compare(parentName(a), parentName(b)),
      );
    }
    visit(null);
    categories.forEach((category) => {
      if (!visited.has(category.id)) result.push(category);
    });
    return result;
  }, [categories, categoryById, sort]);

  const filteredCategories = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("vi");
    return orderedCategories.filter((category) => {
      if (
        normalizedSearch &&
        !`${category.name} ${category.slug}`
          .toLocaleLowerCase("vi")
          .includes(normalizedSearch)
      ) {
        return false;
      }
      if (visibility === "VISIBLE" && !category.isVisible) return false;
      if (visibility === "HIDDEN" && category.isVisible) return false;
      if (parentFilter === "ROOT" && category.parentId !== null) return false;
      if (
        parentFilter !== "ALL" &&
        parentFilter !== "ROOT" &&
        category.parentId !== parentFilter
      ) {
        return false;
      }
      return true;
    });
  }, [orderedCategories, parentFilter, search, visibility]);

  const total = filteredCategories.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;
  const rows = filteredCategories.slice(start, start + PAGE_SIZE);

  const parentFilterOptions: AdminSelectOption<string>[] = [
    { value: "ALL", label: "Danh mục cha: Tất cả" },
    { value: "ROOT", label: "Không có danh mục cha" },
    ...categories
      .filter((category) =>
        categories.some((item) => item.parentId === category.id),
      )
      .map((category) => ({
        value: category.id,
        label: `Con của: ${category.name}`,
      })),
  ];

  async function refreshCategories() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["categories"] }),
      queryClient.invalidateQueries({ queryKey: ["home"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "categories"] }),
      queryClient.invalidateQueries({
        queryKey: ["admin", "product-form-options"],
      }),
    ]);
  }

  async function handleSave(input: CategoryInput) {
    setIsSaving(true);
    setFormError("");
    try {
      if (formCategory) {
        await updateAdminCategory(formCategory.id, formCategory.version, input);
        setMessage("Cập nhật danh mục thành công.");
      } else {
        await createAdminCategory(input);
        setMessage("Thêm danh mục thành công.");
      }
      await refreshCategories();
      setFormCategory(undefined);
    } catch (saveError) {
      setFormError(getCategoryAdminErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggle(category: AdminCategory) {
    setPendingId(category.id);
    setError("");
    try {
      await updateAdminCategory(category.id, category.version, {
        isVisible: !category.isVisible,
      });
      setMessage(
        category.isVisible
          ? "Đã ẩn danh mục khỏi cửa hàng."
          : "Đã hiển thị danh mục trên cửa hàng.",
      );
      await refreshCategories();
    } catch (toggleError) {
      setError(getCategoryAdminErrorMessage(toggleError));
    } finally {
      setPendingId(null);
    }
  }

  async function handleDelete(category: AdminCategory) {
    if (!window.confirm(`Xóa danh mục “${category.name}”?`)) return;
    setPendingId(category.id);
    setError("");
    try {
      await deleteAdminCategory(category.id, category.version);
      setMessage("Xóa danh mục thành công.");
      await refreshCategories();
    } catch (deleteError) {
      setError(getCategoryAdminErrorMessage(deleteError));
    } finally {
      setPendingId(null);
    }
  }

  const hasChildren = (categoryId: string) =>
    categories.some((category) => category.parentId === categoryId);

  return (
    <section className="admin-page admin-categories-page">
      <div className="admin-breadcrumb">For Her / Sản phẩm & kho</div>
      <div className="admin-categories-heading">
        <div>
          <h1>Danh mục cha & con</h1>
          <p>
            Quản lý danh mục, phân cấp cha - con và trạng thái hiển thị trên cửa
            hàng.
          </p>
        </div>
        <div className="admin-categories-heading-actions">
        <button
          type="button"
          className="admin-categories-add-button"
          onClick={() => {
            setFormError("");
            setFormCategory(null);
          }}
        >
          <PlusIcon /> Thêm danh mục
        </button>
        <div className="category-tools">
          <button
            type="button"
            disabled={!total}
            onClick={() => exportCategories(filteredCategories, categoryById)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
            </svg>
            Xuất file
          </button>
        </div>
        </div>
      </div>

      {(error || categoriesQuery.isError) && (
        <div
          className="admin-category-alert admin-category-alert--error"
          role="alert"
        >
          {error || getCategoryAdminErrorMessage(categoriesQuery.error)}
        </div>
      )}
      {notification && (
        <aside
          key={notification.id}
          className="admin-success-toast"
          role="status"
          aria-live="polite"
        >
          <span className="admin-success-toast-icon">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="m7.5 12 3 3 6-6" />
            </svg>
          </span>
          <span className="admin-success-toast-content">
            <strong>{notification.message}</strong>
            <small>{notification.message.startsWith("Xóa")
              ? "Danh mục đã được xóa khỏi hệ thống."
              : notification.message.startsWith("Đã")
                ? "Trạng thái hiển thị đã được cập nhật."
                : "Danh mục đã được lưu vào hệ thống."}</small>
          </span>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => setNotification(null)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
          <span className="admin-success-toast-progress" aria-hidden="true" />
        </aside>
      )}

      <div className="admin-categories-filters">
        <label className="admin-categories-search">
          <SearchIcon />
          <input
            type="search"
            aria-label="Tìm theo tên hoặc slug"
            value={search}
            placeholder="Tìm kiếm theo tên hoặc slug danh mục..."
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <AdminSelect
          id="admin-categories-visibility"
          value={visibility}
          options={VISIBILITY_OPTIONS}
          ariaLabel="Lọc trạng thái danh mục"
          onChange={(value) => {
            setVisibility(value);
            setPage(1);
          }}
        />
        <AdminSelect
          id="admin-categories-parent"
          value={parentFilter}
          options={parentFilterOptions}
          ariaLabel="Lọc theo danh mục cha"
          onChange={(value) => {
            setParentFilter(value);
            setPage(1);
          }}
        />
        <strong>{total} danh mục</strong>
      </div>

      <div className="admin-categories-table-card">
        <div className="admin-categories-table-scroll">
          <table>
            <thead>
              <tr>
                {columns.map(([key, label]) => (
                  <th
                    key={key}
                    aria-sort={
                      sort.key === key
                        ? sort.ascending
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                  >
                    <button type="button" onClick={() => sortBy(key)}>
                      {label}
                    </button>
                  </th>
                ))}
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {categoriesQuery.isLoading ? (
                <tr>
                  <td colSpan={5} className="admin-categories-empty">
                    Đang tải danh mục...
                  </td>
                </tr>
              ) : filteredCategories.length ? (
                rows.map((category) => (
                  <tr key={category.id}>
                    <td data-label={columns[0][1]}>
                      <div
                        className={
                          "category-name" +
                          (category.parentId ? " is-child" : "")
                        }
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
                        </svg>
                        <div>
                          <strong>{category.name}</strong>
                          <small>{category.slug}</small>
                        </div>
                      </div>
                    </td>
                    <td data-label={columns[1][1]}>
                      {category.parentId
                        ? (categoryById.get(category.parentId)?.name ??
                          "Danh mục không tồn tại")
                        : "Không có"}
                    </td>
                    <td data-label={columns[2][1]}>
                      <button
                        type="button"
                        className={`admin-category-status${category.isVisible ? " is-visible" : ""}`}
                        disabled={pendingId === category.id}
                        onClick={() => void handleToggle(category)}
                      >
                        <i />
                        {category.isVisible ? "Đang hiển thị" : "Đang ẩn"}
                      </button>
                    </td>
                    <td data-label={columns[3][1]}>{category.productCount} sản phẩm</td>
                    <td data-actions="">
                      <div className="admin-category-actions">
                        <button
                          type="button"
                          disabled={pendingId === category.id}
                          onClick={() => {
                            setFormError("");
                            setFormCategory(category);
                          }}
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          disabled={pendingId === category.id}
                          onClick={() => void handleToggle(category)}
                        >
                          {category.isVisible ? "Ẩn" : "Hiện"}
                        </button>
                        {account?.role === "ADMIN" && (
                          <button
                            type="button"
                            className="is-danger"
                            title={
                              hasChildren(category.id)
                                ? "Danh mục đang có danh mục con"
                                : category.productCount
                                  ? "Danh mục đang có sản phẩm"
                                  : undefined
                            }
                            disabled={
                              pendingId === category.id ||
                              hasChildren(category.id) ||
                              category.productCount > 0
                            }
                            onClick={() => void handleDelete(category)}
                          >
                            Xóa
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="admin-categories-empty">
                    {categories.length
                      ? "Không có danh mục phù hợp bộ lọc."
                      : "Chưa có danh mục trong hệ thống."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="admin-products-table-footer">
          <span>
            Hiển thị {total ? start + 1 : 0} - {start + rows.length} trong số{" "}
            {total} bản ghi
          </span>
          {pages > 1 && (
            <nav
              className="admin-products-pagination"
              aria-label="Phân trang danh mục"
            >
              <button
                type="button"
                aria-label="Trang trước"
                disabled={current === 1}
                onClick={() => setPage(current - 1)}
              >
                ‹
              </button>
              {Array.from(
                { length: Math.min(5, pages) },
                (_, i) => Math.max(1, Math.min(current - 2, pages - 4)) + i,
              ).map((n) => (
                <button
                  type="button"
                  key={n}
                  aria-current={current === n ? "page" : undefined}
                  className={current === n ? "is-active" : ""}
                  onClick={() => setPage(n)}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                aria-label="Trang sau"
                disabled={current === pages}
                onClick={() => setPage(current + 1)}
              >
                ›
              </button>
            </nav>
          )}
        </footer>
      </div>
      <p className="admin-categories-note">
        Chỉ xóa được danh mục khi không còn sản phẩm, danh mục con hoặc bảng
        size liên kết.
      </p>

      {formCategory !== undefined && (
        <CategoryFormModal
          key={formCategory?.id ?? "new-category"}
          category={formCategory}
          categories={categories}
          isSaving={isSaving}
          error={formError}
          onClose={() => {
            if (!isSaving) setFormCategory(undefined);
          }}
          onSave={handleSave}
        />
      )}
    </section>
  );
}

