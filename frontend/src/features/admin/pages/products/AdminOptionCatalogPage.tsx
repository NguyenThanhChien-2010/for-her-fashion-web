import { getAdminErrorMessage } from "../../api/shared/adminError";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { resolveProductColor } from "@/shared/lib/productColor";
import {
  createAdminColor,
  createAdminSize,
  fetchAdminColors,
  fetchAdminSizes,
  updateAdminColor,
  updateAdminSize,
  deleteAdminOption,
} from "../../api/products/products.api";
import { AdminSelect } from "../../components/shared/AdminSelect";

type CatalogKind = "colors" | "sizes";
interface Entry {
  id: string;
  name: string;
  colorSku?: string;
  hex: string | null;
  group: string;
}
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .toLowerCase();
function colorGroup(name: string) {
  const value = normalize(name);
  if (/duc lo|gam/.test(value)) return "Đục lỗ & Gấm";
  if (/caro|soc/.test(value)) return "Caro & Sọc";
  if (/hoa|cham|(^| )bi( |$)|buom|theu/.test(value)) return "Hoa & Họa tiết";
  return "Đơn sắc";
}
function sizeGroup(code: string, name: string) {
  if (
    /^(FREE\s*SIZE|FS|ONE\s*SIZE)$/i.test(code) ||
    /free\s*size|one\s*size/i.test(name)
  )
    return "Freesize";
  return /^\d+$/.test(code) ? "Size số" : "Size chữ";
}

function CatalogForm({
  kind,
  entry,
  saving,
  error,
  onClose,
  onSave,
}: {
  kind: CatalogKind;
  entry: Entry | null;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (input: {
    name: string;
    code: string;
    hex?: string;
  }) => Promise<void>;
}) {
  const [name, setName] = useState(entry?.name ?? "");
  const [code, setCode] = useState(
    (kind === "colors" ? entry?.colorSku : entry?.id) ?? "",
  );
  const [hex, setHex] = useState(entry?.hex ?? "");
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.querySelector<HTMLInputElement>("input")?.focus();
    return () => previous?.focus();
  }, []);
  function submit(event: FormEvent) {
    event.preventDefault();
    void onSave({
      name: name.trim(),
      code,
      ...(hex ? { hex } : {}),
    });
  }
  return (
    <div
      className="admin-category-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        ref={dialog}
        className="admin-category-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="option-form-title"
        onKeyDown={(event) => {
          if (event.key === "Escape" && !saving) {
            event.stopPropagation();
            onClose();
          }
          if (event.key === "Tab") {
            const nodes = Array.from(
              dialog.current?.querySelectorAll<HTMLElement>(
                "button:not(:disabled), input:not(:disabled)",
              ) ?? [],
            );
            if (event.shiftKey && document.activeElement === nodes[0]) {
              event.preventDefault();
              nodes.at(-1)?.focus();
            } else if (
              !event.shiftKey &&
              document.activeElement === nodes.at(-1)
            ) {
              event.preventDefault();
              nodes[0]?.focus();
            }
          }
        }}
      >
        <header>
          <div>
            <h2 id="option-form-title">
              {entry
                ? kind === "colors"
                  ? "Sửa màu"
                  : "Sửa size"
                : kind === "colors"
                  ? "Thêm màu mới"
                  : "Tạo size mới"}
            </h2>
            <p>
              {kind === "colors"
                ? "Màu dùng chung cho sản phẩm và biến thể."
                : "Size dùng chung cho biến thể và bảng hướng dẫn size."}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            disabled={saving}
            onClick={onClose}
          >
            ×
          </button>
        </header>
        <form onSubmit={submit}>
          {error && (
            <div className="admin-category-form-error" role="alert">
              {error}
            </div>
          )}
          <label className="admin-category-form-field">
            <span>
              {kind === "colors" ? "Tên màu" : "Tên size"} <em>*</em>
            </span>
            <input
              required
              maxLength={60}
              value={name}
              disabled={saving}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="admin-category-form-field">
            <span>
              {kind === "colors" ? "SKU màu" : "Mã size"} <em>*</em>
            </span>
            <input
              required
              placeholder={kind === "colors" ? "Nhập SKU màu" : undefined}
              maxLength={10}
              pattern="[A-Za-z0-9]{1,10}"
              title="Từ 1 đến 10 chữ cái không dấu hoặc chữ số"
              value={code}
              readOnly={kind === "sizes" && Boolean(entry)}
              disabled={saving}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
            />
          </label>
          {kind === "colors" && (
            <label className="admin-category-form-field">
              <span>Mã màu HEX <em>*</em></span>
              <div className="option-hex-input">
                <input
                  type="color"
                  aria-label="Chọn màu"
                  value={/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#b31f29"}
                  disabled={saving}
                  onChange={(event) => setHex(event.target.value)}
                />
                <input
                  required
                  aria-label="Mã HEX"
                  placeholder="#RRGGBB"
                  pattern="#[0-9A-Fa-f]{6}"
                  maxLength={7}
                  value={hex}
                  disabled={saving}
                  onChange={(event) => setHex(event.target.value)}
                />
              </div>
            </label>
          )}
          <footer>
            <button
              type="button"
              className="admin-category-cancel-button"
              disabled={saving}
              onClick={onClose}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="admin-category-save-button"
              disabled={saving}
            >
              {saving ? "Đang lưu..." : "Lưu"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function AdminOptionCatalogPage({ kind }: { kind: CatalogKind }) {
  const isColor = kind === "colors";
  const title = isColor ? "Bảng màu" : "Bảng size";
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const account = getAuthAccount();
  const canCreate = isColor
    ? account?.role === "ADMIN"
    : ["ADMIN", "STAFF"].includes(account?.role ?? "");
  const query = useQuery({
    queryKey: ["admin", kind],
    queryFn: async () =>
      kind === "colors" ? await fetchAdminColors() : await fetchAdminSizes(),
  });
  const entries = useMemo<Entry[]>(() => {
    const rows = (query.data ?? []).map((item) => {
      if ("id" in item)
        return {
          id: item.id,
          name: item.name,
          colorSku: item.skuSuffix,
          hex: item.hex,
          group: colorGroup(item.name),
        };
      return {
        id: item.code,
        name: item.label,
        hex: null,
        group: sizeGroup(item.code, item.label),
      };
    });
    return isColor
      ? rows
      : rows.sort((a, b) => {
          if (a.group === b.group && a.group === "Size số")
            return Number(a.id) - Number(b.id);
          return (
            ["Size chữ", "Size số", "Freesize"].indexOf(a.group) -
            ["Size chữ", "Size số", "Freesize"].indexOf(b.group)
          );
        });
  }, [query.data, isColor]);
  const groups = [...new Set(entries.map((item) => item.group))];
  const results = entries.filter(
    (item) =>
      (isColor || !group || item.group === group) &&
      normalize([item.name, item.id, item.colorSku].join(" ")).includes(
        normalize(search),
      ),
  );
  const pageSize = 10;
  const pages = Math.max(1, Math.ceil(results.length / pageSize));
  const current = Math.min(page, pages),
    start = (current - 1) * pageSize;
  const rows = results.slice(start, start + pageSize);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  async function save(input: {
    name: string;
    code: string;
    hex?: string;
  }) {
    setSaving(true);
    setError("");
    try {
      if (editing) {
        if (isColor)
          await updateAdminColor(editing.id, {
            name: input.name,
            ...(input.code !== editing.colorSku && { skuSuffix: input.code }),
            hex: input.hex ?? null,
          });
        else
          await updateAdminSize(editing.id, {
            name: input.name,
          });
      } else if (isColor)
        await createAdminColor({
          name: input.name,
          skuSuffix: input.code,
          ...(input.hex ? { hex: input.hex } : {}),
        });
      else
        await createAdminSize({
          name: input.name,
          code: input.code,
        });
      setOpen(false);
      setNotice(
        editing
          ? isColor
            ? "Cập nhật màu thành công"
            : "Cập nhật size thành công"
          : isColor
            ? "Thêm màu thành công"
            : "Tạo size thành công",
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", kind] }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "product-form-options"],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["home"] }),
      ]);
    } catch (err) {
      setError(getAdminErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }
  async function remove(entry: Entry) {
    if (
      !window.confirm(
        `Xóa ${isColor ? "màu" : "size"} “${entry.name}”? Chỉ xóa khi chưa được sử dụng.`,
      )
    )
      return;
    setDeleting(entry.id);
    setError("");
    try {
      await deleteAdminOption(kind, entry.id);
      setNotice(isColor ? "Xóa màu thành công" : "Xóa size thành công");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", kind] }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "product-form-options"],
        }),
      ]);
    } catch (err) {
      setError(getAdminErrorMessage(err));
    } finally {
      setDeleting(null);
    }
  }
  return (
    <section className="admin-page admin-option-catalog">
      <div className="admin-breadcrumb">For Her / Sản phẩm & kho / {title}</div>
      <header className="admin-product-page-heading">
        <div>
          <h1>{title}</h1>
          <p>
            {isColor
              ? "Mỗi màu có một mã SKU riêng."
              : "Quản lý mã size, tên hiển thị và nhóm size."}
          </p>
        </div>
        <div className="option-catalog-heading-actions">
        {!isColor && <Link to="/admin/sizes" className="option-catalog-back">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6-6 6 6 6M4 12h16"/></svg>
          Quay lại
        </Link>}
        {canCreate && (
          <button
            type="button"
            className="admin-product-new-button"
            onClick={() => {
              setError("");
              setEditing(null);
              setOpen(true);
            }}
          >
            ＋ {isColor ? "Thêm màu mới" : "Tạo size mới"}
          </button>
        )}
        </div>
      </header>
      {!open && error && (
        <div
          className="admin-category-alert admin-category-alert--error"
          role="alert"
        >
          {error}
        </div>
      )}
      {notice && (
        <aside className="admin-success-toast" role="status">
          <span className="admin-success-toast-icon">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="m7.5 12 3 3 6-6" />
            </svg>
          </span>
          <span className="admin-success-toast-content">
            <strong>{notice}</strong>
            <small>Đã lưu vào hệ thống.</small>
          </span>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => setNotice("")}
          >
            ×
          </button>
          <span className="admin-success-toast-progress" aria-hidden="true" />
        </aside>
      )}
      <div className="option-catalog-toolbar">
        <input
          type="search"
          aria-label={isColor ? "Tìm màu" : "Tìm size"}
          placeholder={
            isColor
              ? "Tìm tên màu hoặc SKU màu..."
              : "Tìm mã hoặc tên size..."
          }
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        {!isColor && <AdminSelect
          id={"catalog-" + kind}
          ariaLabel="Lọc nhóm"
          value={group}
          options={[
            { value: "", label: "Tất cả nhóm" },
            ...groups.map((value) => ({ value, label: value })),
          ]}
          onChange={(value) => {
            setGroup(value);
            setPage(1);
          }}
        />}
        <span>
          {results.length} {isColor ? "màu" : "size"}
        </span>
      </div>
      {query.isError && (
        <div
          className="admin-category-alert admin-category-alert--error"
          role="alert"
        >
          {getAdminErrorMessage(query.error)}
          <button type="button" onClick={() => void query.refetch()}>
            Thử lại
          </button>
        </div>
      )}
      <div className="option-catalog-table">
        <div className="option-catalog-scroll">
          <table>
            <thead>
              <tr>
                <th>{isColor ? "Màu sắc" : "Mã size"}</th>
                <th>{isColor ? "Mã HEX" : "Tên size"}</th>
                <th>{isColor ? "SKU màu" : "Nhóm"}</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {query.isLoading ? (
                <tr>
                  <td colSpan={4}>Đang tải dữ liệu...</td>
                </tr>
              ) : rows.length ? (
                rows.map((item) => (
                  <tr key={item.id}>
                    <td data-label={isColor ? "Màu sắc" : "Mã size"}>
                      {isColor ? (
                        <span className="option-color-name">
                          <i
                            style={{
                              background: resolveProductColor("", {
                                name: item.name,
                                hex: item.hex,
                              }).hex,
                            }}
                          />
                          <strong>{item.name}</strong>
                        </span>
                      ) : (
                        <strong>{item.id}</strong>
                      )}
                    </td>
                    <td data-label={isColor ? "Mã HEX" : "Tên size"}>
                      {isColor
                        ? item.hex || (
                            <span className="option-muted">Chưa có mã HEX</span>
                          )
                        : item.name}
                    </td>
                    <td data-label={isColor ? "SKU màu" : "Nhóm"}>
                      {isColor ? (
                        <code>{item.colorSku}</code>
                      ) : (
                        <span className="option-group-badge">{item.group}</span>
                      )}
                    </td>
                    <td data-actions="">
                      <div className="admin-category-actions">
                        {canCreate && (
                          <button
                            type="button"
                            disabled={deleting !== null}
                            onClick={() => {
                              setEditing(item);
                              setError("");
                              setOpen(true);
                            }}
                          >
                            Sửa
                          </button>
                        )}
                        {account?.role === "ADMIN" && (
                          <button
                            type="button"
                            className="is-danger"
                            disabled={deleting !== null}
                            onClick={() => void remove(item)}
                          >
                            {deleting === item.id ? "Đang xóa..." : "Xóa"}
                          </button>
                        )}
                        {!canCreate && (
                          <span className="option-muted">Chỉ xem</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>
                    {entries.length
                      ? "Không có kết quả phù hợp."
                      : "Chưa có dữ liệu."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="admin-products-table-footer">
          <span>
            Hiển thị {results.length ? start + 1 : 0} - {start + rows.length}{" "}
            trong số {results.length} bản ghi
          </span>
          {pages > 1 && <nav className="admin-products-pagination" aria-label="Phân trang">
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
                aria-current={n === current ? "page" : undefined}
                className={n === current ? "is-active" : ""}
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
          </nav>}
        </footer>
      </div>
      {isColor && (
        <p className="option-catalog-note">
          Màu thiếu mã HEX dùng chấm màu tham
          khảo theo tên.
        </p>
      )}
      {open && (
        <CatalogForm
          key={editing?.id ?? "new"}
          kind={kind}
          entry={editing}
          saving={saving}
          error={error}
          onClose={() => setOpen(false)}
          onSave={save}
        />
      )}
    </section>
  );
}

export function AdminColorsPage() {
  return <AdminOptionCatalogPage key="colors" kind="colors" />;
}
export function AdminSizeCodesPage() {
  return <AdminOptionCatalogPage key="sizes" kind="sizes" />;
}
