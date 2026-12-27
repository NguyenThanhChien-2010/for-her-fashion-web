import { getAdminErrorMessage } from "../../api/shared/adminError";
import { AccountDialog } from "../../components/shared/AccountDialog";
import { AdminToast } from "../../components/shared/AdminToast";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AdminSelect } from "../../components/shared/AdminSelect";
import { fetchAdminCategories } from "../../api/products/categories.api";
import {
  fetchAdminProduct,
  fetchAdminProducts,
  fetchAdminSizes,
} from "../../api/products/products.api";
import { deleteSizeChart, getSizeChart, listSizeCharts, saveSizeChart } from "../../api/products/size-charts.api";
import type { SizeChart, SizeChartInput } from "../../types/products/size-charts.types";

const defaultColumns = [
  ["shoulder", "Vai"],
  ["chest", "Ngực"],
  ["waist", "Eo"],
  ["hip", "Hông"],
] as const;
const aoDaiColumns = [
  ["length", "Dài"],
  ["sleeveLength", "Dài tay"],
  ["chest", "Ngực"],
  ["waist", "Eo"],
] as const;
const officeTopColumns = [
  ["v1", "V1"],
  ["sleeveLength", "Dài tay"],
  ["shirtLength", "Dài áo"],
] as const;
const bottomColumns = [
  ["v2", "V2"],
  ["bottomLength", "Dài"],
] as const;
const allColumns = [...defaultColumns, ...aoDaiColumns, ...officeTopColumns, ...bottomColumns];
const normalizeFormName = (name: string) =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const isDesignerDress = (name: string) => normalizeFormName(name).replace(/đ/g, "d") === "dam thiet ke";
const isSkirt = (name: string) => normalizeFormName(name) === "chan vay";
const isTrousers = (name: string) => normalizeFormName(name) === "quan";
const isAoDai = (name: string) =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toLowerCase().trim() === "ao dai";
const isOfficeTop = (name: string) => {
  const normalized = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return normalized.includes("ao kieu") && normalized.includes("cong so");
};
interface Row {
  key: string;
  sizeCode: string;
  values: Record<string, string>;
  extra: Record<string, number>;
}
const emptyRow = (): Row => ({
  key: crypto.randomUUID(),
  sizeCode: "",
  values: Object.fromEntries(allColumns.map(([key]) => [key, ""])),
  extra: {},
});

function SizeChartEditor({
  chart,
  onSaved,
  onCancel,
}: {
  chart?: SizeChart;
  onSaved: (chart: SizeChart) => void;
  onCancel: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(chart?.name ?? "");
  const [scopeType, setScopeType] = useState<SizeChartInput["scopeType"]>(
    chart?.scopeType ?? "GROUP",
  );
  const [scopeId, setScopeId] = useState(chart?.scopeId ?? "");
  const [instructions, setInstructions] = useState(chart?.instructions ?? "");
  const [measurementForm, setMeasurementForm] = useState(
    chart?.rows.some((row) => "v2" in row.measurements || "bottomLength" in row.measurements)
      ? "bottoms"
      : chart?.rows.some((row) => "v1" in row.measurements || "shirtLength" in row.measurements)
      ? "office-top"
      : chart?.rows.some((row) => "length" in row.measurements)
        ? "ao-dai"
        : chart ? "other" : "",
  );
  const [customColumns, setCustomColumns] = useState<[string, string][]>(() =>
    Array.from(new Set(chart?.rows.flatMap((row) => Object.keys(row.measurements)) ?? []))
      .filter((key) => !allColumns.some(([knownKey]) => knownKey === key))
      .map((key) => [key, key]),
  );
  const [addingMeasurement, setAddingMeasurement] = useState(false);
  const [measurementName, setMeasurementName] = useState("");
  const [measurementError, setMeasurementError] = useState("");
  const [search, setSearch] = useState("");
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const productSearchRef = useRef<HTMLInputElement>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [rows, setRows] = useState<Row[]>(
    () =>
      chart?.rows.map((row) => ({
        key: crypto.randomUUID(),
        sizeCode: row.sizeCode,
        extra: row.measurements,
        values: {
          ...Object.fromEntries(allColumns.map(([key]) => [key, ""])),
          ...Object.fromEntries(Object.entries(row.measurements).map(([key, value]) => [key, String(value)])),
        },
      })) ?? [emptyRow()],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setSearchTerm(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  const sizes = useQuery({
    queryKey: ["admin", "sizes"],
    queryFn: fetchAdminSizes,
  });
  const categories = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: fetchAdminCategories,
  });
  const categoryForms = (categories.data ?? []).map((category) => ({
    value: isAoDai(category.name) ? "ao-dai" : isDesignerDress(category.name) ? "designer-dress" : isOfficeTop(category.name) ? "office-top"
      : isSkirt(category.name) ? "skirt" : isTrousers(category.name) ? "trousers" : category.id,
    label: category.name,
  }));
  const selectedFormName = categoryForms.find((form) => form.value === measurementForm)?.label;
  const usesAoDaiForm = measurementForm === "ao-dai" || measurementForm === "designer-dress" ||
    isAoDai(selectedFormName ?? "");
  const usesOfficeTopForm = measurementForm === "office-top" ||
    isOfficeTop(selectedFormName ?? "");
  const usesBottomForm = ["skirt", "trousers", "bottoms"].includes(measurementForm);
  const columns: readonly (readonly [string, string])[] = [
    ...(usesBottomForm ? bottomColumns : usesOfficeTopForm ? officeTopColumns : usesAoDaiForm ? aoDaiColumns : []),
    ...customColumns,
  ];
  function removeMeasurement(key: string) {
    setCustomColumns((current) => current.filter(([columnKey]) => columnKey !== key));
    setRows((current) => current.map((row) => ({
      ...row,
      values: Object.fromEntries(Object.entries(row.values).filter(([field]) => field !== key)),
      extra: Object.fromEntries(Object.entries(row.extra).filter(([field]) => field !== key)),
    })));
  }
  function addMeasurement() {
    const label = measurementName.trim();
    if (!label) {
      setMeasurementError("Vui lòng nhập tên số đo.");
      return;
    }
    const normalized = label.normalize("NFC").toLocaleLowerCase("vi");
    if ([...allColumns, ...customColumns].some(([key, name]) =>
      [key, name].some((value) => value.normalize("NFC").toLocaleLowerCase("vi") === normalized),
    )) {
      setMeasurementError("Tên số đo đã tồn tại.");
      return;
    }
    setCustomColumns((current) => [...current, [label, label]]);
    setRows((current) => current.map((row) => ({ ...row, values: { ...row.values, [label]: "" } })));
    setMeasurementName("");
    setMeasurementError("");
    setAddingMeasurement(false);
  }
  const activeForm = measurementForm === "ao-dai" && chart?.scopeType === "GROUP" &&
    isDesignerDress(categories.data?.find((category) => category.id === chart.scopeId)?.name ?? "")
    ? "designer-dress"
    : measurementForm === "bottoms"
    ? (scopeType === "GROUP" && isTrousers(categories.data?.find((category) => category.id === scopeId)?.name ?? "") ? "trousers" : "skirt")
    : measurementForm;
  const products = useQuery({
    queryKey: ["admin", "size-chart-products", searchTerm],
    queryFn: () =>
      fetchAdminProducts({
        page: 1,
        limit: 50,
        search: searchTerm || undefined,
      }),
    enabled: scopeType === "PRODUCT",
  });
  const selectedProduct = useQuery({
    queryKey: ["admin", "size-chart-product", scopeId],
    queryFn: () => fetchAdminProduct(scopeId),
    enabled: scopeType === "PRODUCT" && Boolean(scopeId),
  });
  const productOptions = (products.data?.items ?? []).map((item) => ({
    value: item.id,
    label: item.name + " · " + item.baseCode,
  }));
  if (
    scopeType === "PRODUCT" &&
    scopeId &&
    !productOptions.some((item) => item.value === scopeId)
  ) {
    productOptions.unshift({
      value: scopeId,
      label: selectedProduct.data?.name ?? "Sản phẩm #" + scopeId,
    });
  }
  const targets =
    scopeType === "PRODUCT"
      ? productOptions
      : (categories.data ?? []).map((item) => ({
          value: item.id,
          label: item.name,
        }));
  function updateRow(key: string, field: string, value: string) {
    setRows((current) =>
      current.map((row) =>
        row.key !== key
          ? row
          : field === "sizeCode"
            ? { ...row, sizeCode: value }
            : { ...row, values: { ...row.values, [field]: value } },
      ),
    );
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!name.trim() || (scopeType === "GROUP" && !scopeId)) {
      setError("Vui lòng nhập tên bảng và chọn phạm vi áp dụng.");
      return;
    }
    if (!rows.length || rows.some((row) => !row.sizeCode)) {
      setError("Vui lòng chọn size cho từng dòng.");
      return;
    }
    if (new Set(rows.map((row) => row.sizeCode)).size !== rows.length) {
      setError("Mỗi size chỉ được xuất hiện một lần.");
      return;
    }
    if (
      rows.some((row) =>
        columns.some(
          ([key]) =>
            (row.values[key] ?? "").trim() !== "" &&
            (!Number.isFinite(Number(row.values[key])) ||
              Number(row.values[key]) <= 0),
        ),
      )
    ) {
      setError("Số đo đã nhập phải là số lớn hơn 0.");
      return;
    }
    setSaving(true);
    try {
      const result = await saveSizeChart(
        {
          name: name.trim(),
          scopeType,
          ...(scopeId ? { scopeId } : {}),
          unit: "cm",
          instructions,
          rows: rows.map((row) => ({
            sizeCode: row.sizeCode,
            measurements: {
              ...Object.fromEntries(
                columns
                  .filter(([key]) => (row.values[key] ?? "").trim() !== "")
                  .map(([key]) => [key, Number(row.values[key])]),
              ),
            },
          })),
        },
        chart,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "size-charts"] }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "product-form-options"],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin", "categories"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["home"] }),
      ]);
      onSaved(result);
    } catch (err) {
      setError(getAdminErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }
  const loadError =
    sizes.error ?? categories.error ?? products.error ?? selectedProduct.error;
  return (
    <form className="size-chart-editor" onSubmit={submit}>
      <h2>Thông tin bảng size</h2>
      {(error || loadError) && (
        <AdminToast type="error" title={error || getAdminErrorMessage(loadError)}
          onClose={error ? () => setError("") : undefined} />
      )}
      {chart?.sharedScope && <p className="size-chart-shared-notice" role="status">
        Bảng size đang được dùng chung. Thay đổi số đo sẽ áp dụng cho tất cả sản phẩm và danh mục đang liên kết.
      </p>}
      <fieldset disabled={saving}>
        <legend>1. Thông tin chung</legend>
        <div className="size-chart-general">
          <label className="size-chart-name">
            <span>
              Tên bảng <em>*</em>
            </span>
            <input
              required
              maxLength={150}
              placeholder="Nhập tên bảng size"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <div className="size-chart-field size-chart-scope">
            <span>
              Phạm vi áp dụng <em>*</em>
            </span>
            <AdminSelect
              id="chart-scope"
              ariaLabel="Phạm vi áp dụng"
              value={scopeType}
              options={[
                { value: "GROUP", label: "Theo danh mục" },
                { value: "PRODUCT", label: "Riêng sản phẩm" },
              ]}
              onChange={(value) => {
                if (value !== scopeType) {
                  setScopeType(value);
                  setScopeId("");
                  setSearch("");
                }
              }}
            />
          </div>
          <div className="size-chart-unit size-chart-field">
            <span>Đơn vị</span>
            <div className="size-chart-unit-control" aria-label="Đơn vị số đo: cm">
              <span>cm</span>
            </div>
          </div>
          <div className="size-chart-field size-chart-target">
            <label htmlFor={scopeType === "PRODUCT" ? "chart-product-search" : undefined}>
              {scopeType === "PRODUCT" ? "Sản phẩm áp dụng (có thể chọn sau)" : "Danh mục áp dụng"} {scopeType === "GROUP" && <em>*</em>}
            </label>
            {scopeType === "PRODUCT" ? (
              <>
                <div className="size-chart-product-picker" onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) setProductPickerOpen(false);
                }} onKeyDown={(event) => {
                  if (event.key === "Escape") setProductPickerOpen(false);
                }}>
                  <div className="size-chart-search">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                      <circle cx="10.5" cy="10.5" r="7" /><path d="m16 16 5 5" />
                    </svg>
                    <input
                      ref={productSearchRef}
                              id="chart-product-search"
                      role="combobox"
                      aria-label="Tìm sản phẩm áp dụng"
                      aria-expanded={productPickerOpen}
                      aria-controls="chart-product-options"
                      aria-autocomplete="list"
                      autoComplete="off"
                      placeholder="Tìm tên sản phẩm hoặc SKU..."
                      value={search}
                      onFocus={() => setProductPickerOpen(true)}
                      onChange={(event) => { setSearch(event.target.value); setProductPickerOpen(true); }}
                      onKeyDown={(event) => {
                        if (event.key === "ArrowDown") {
                          event.preventDefault();
                          setProductPickerOpen(true);
                          document.querySelector<HTMLButtonElement>("#chart-product-options button")?.focus();
                        }
                        if (event.key === "Enter") event.preventDefault();
                      }}
                    />
                  </div>
                  {productPickerOpen && (
                    <div className="size-chart-product-options" id="chart-product-options" role="listbox" aria-label="Sản phẩm áp dụng">
                      {products.isFetching ? <p>Đang tìm sản phẩm...</p> : products.isError ? <p>Không thể tải sản phẩm. Vui lòng thử lại.</p> : !productOptions.length ? <p>Không tìm thấy sản phẩm.</p> : productOptions.map((product) => (
                        <button type="button" role="option" aria-selected={product.value === scopeId} key={product.value}
                          onClick={() => { setScopeId(product.value); setSearch(""); setProductPickerOpen(false); }}>
                          {product.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="size-chart-selected-products">
                  {scopeId && <span className="size-chart-product-chip">
                    {selectedProduct.data?.name ?? productOptions.find((product) => product.value === scopeId)?.label ?? "Đang tải sản phẩm..."}
                    <button type="button" aria-label="Bỏ sản phẩm đã chọn" onClick={() => setScopeId("")}>×</button>
                  </span>}
                  <button type="button" className="size-chart-add-product" onClick={() => productSearchRef.current?.focus()}>
                    <span aria-hidden="true">＋</span> {scopeId ? "Đổi sản phẩm" : "Thêm sản phẩm"}
                  </button>
                  <span className="size-chart-selected-count" role="status">Đã chọn {scopeId ? 1 : 0}</span>
                </div>
              </>
            ) : (
              <AdminSelect id="chart-target" ariaLabel="Chọn danh mục áp dụng" value={scopeId}
                options={[{ value: "", label: "Chọn danh mục" }, ...targets]} onChange={setScopeId} />
            )}
          </div>
        </div>
      </fieldset>
      <fieldset disabled={saving}>
        <legend className="size-chart-measurement-heading">
          <span>2. Số đo theo size</span>
          <div className="size-chart-form-picker">
            <AdminSelect
              id="chart-measurement-form"
              ariaLabel="Chọn theo form"
              value={activeForm}
              options={[
                { value: "", label: "Chọn theo form" },
                ...categoryForms,
                ...(!categoryForms.some((form) => isAoDai(form.label))
                  ? [{ value: "ao-dai", label: "Áo dài" }] : []),
                ...(!categoryForms.some((form) => isOfficeTop(form.label))
                  ? [{ value: "office-top", label: "Áo kiểu – công sở" }] : []),
                ...(!categoryForms.some((form) => form.value === "skirt")
                  ? [{ value: "skirt", label: "Chân váy" }] : []),
                ...(!categoryForms.some((form) => form.value === "trousers")
                  ? [{ value: "trousers", label: "Quần" }] : []),
                ...(!categoryForms.some((form) => form.value === "designer-dress")
                  ? [{ value: "designer-dress", label: "Đầm thiết kế" }] : []),
                { value: "other", label: "Khác" },
              ]}
              onChange={setMeasurementForm}
            />
          </div>
        </legend>
        {measurementForm && <>
        {addingMeasurement && (
          <div className="size-chart-add-measurement">
            <label htmlFor="chart-measurement-name">Tên số đo mới</label>
            <div>
              <input id="chart-measurement-name" autoFocus maxLength={80}
                placeholder="Ví dụ: Bắp tay" value={measurementName}
                aria-invalid={Boolean(measurementError)}
                aria-describedby={measurementError ? "chart-measurement-error" : undefined}
                onChange={(event) => { setMeasurementName(event.target.value); setMeasurementError(""); }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") { event.preventDefault(); addMeasurement(); }
                  if (event.key === "Escape") { event.preventDefault(); setAddingMeasurement(false); }
                }} />
              <button type="button" onClick={addMeasurement}>Thêm số đo</button>
              <button type="button" onClick={() => { setAddingMeasurement(false); setMeasurementError(""); }}>Hủy</button>
            </div>
            {measurementError && <p id="chart-measurement-error" role="alert">{measurementError}</p>}
          </div>
        )}
        <div className="size-chart-measurements" style={{ width: `min(100%, ${columns.length * 145 + 292}px)` }}>

          <table style={{ minWidth: `var(--measurement-width, ${columns.length * 110 + 290}px)` }}>
            <thead>
              <tr>
                <th>
                  Size <em>*</em>
                </th>
                {columns.map(([key, label]) => (
                  <th key={key}>
                    <div className="size-chart-measurement-label">
                      <span>{label} (cm)</span>
                      {customColumns.some(([columnKey]) => columnKey === key) && (
                        <button type="button" className="size-chart-remove size-chart-remove-column"
                          aria-label={"Xóa số đo " + label} title={"Xóa số đo " + label}
                          onClick={() => removeMeasurement(key)}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </th>
                ))}
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <td data-label="Size *">
                    <AdminSelect
                      portal
                      id={`chart-row-size-${row.key}`}
                      ariaLabel="Size của dòng số đo"
                      value={row.sizeCode}
                      options={[
                        { value: "", label: "Size" },
                        ...(sizes.data ?? [])
                          .filter((size) => size.code === row.sizeCode || !rows.some((other) => other.sizeCode === size.code))
                          .map((size) => ({ value: size.code, label: size.code })),
                        ...(row.sizeCode && !sizes.data?.some((size) => size.code === row.sizeCode)
                          ? [{ value: row.sizeCode, label: row.sizeCode }]
                          : []),
                      ]}
                      onChange={(value) => updateRow(row.key, "sizeCode", value)}
                    />
                  </td>
                  {columns.map(([key, label]) => (
                    <td key={key} data-label={label + " (cm)"}>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        aria-label={
                          label + " của size " + (row.sizeCode || "chưa chọn")
                        }
                        value={row.values[key] ?? ""}
                        onChange={(event) =>
                          updateRow(row.key, key, event.target.value)
                        }
                      />
                    </td>
                  ))}
                  <td data-actions="">
                    <div className="size-chart-cell-actions">
                    <button type="button" className="size-chart-add-column"
                      onClick={() => { setAddingMeasurement(true); setMeasurementError(""); }}>
                      <span aria-hidden="true">+</span> Thêm
                    </button>
                    <button
                      type="button"
                      className="size-chart-remove"
                      aria-label={"Xóa dòng size " + (row.sizeCode || "chưa chọn")}
                      title="Xóa dòng size"
                      onClick={() =>
                        setRows((current) =>
                          current.filter((item) => item.key !== row.key),
                        )
                      }
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6" />
                      </svg>
                    </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="size-chart-row-actions">
          <button
            type="button"
            onClick={() => setRows((current) => [...current, emptyRow()])}
          >
            ＋ Thêm size
          </button>
          <small>Số đo cơ thể tham khảo, đơn vị cm.</small>
        </div>
        </>}
      </fieldset>
      <fieldset disabled={saving}>
        <legend>3. Hướng dẫn chọn size</legend>
        <textarea
          aria-label="Hướng dẫn chọn size"
          placeholder="Nhập hướng dẫn đối chiếu số đo và chọn size..."
          rows={4}
          value={instructions}
          onChange={(event) => setInstructions(event.target.value)}
        />
      </fieldset>
      <footer>
        <button
          type="submit"
          className="size-chart-save"
          disabled={saving || sizes.isPending || categories.isPending}
        >
          {saving ? "ĐANG LƯU..." : "LƯU BẢNG SIZE"}
        </button>
        <button type="button" disabled={saving} onClick={onCancel}>
          HỦY
        </button>
      </footer>
    </form>
  );
}

export function AdminSizeChartsPage() {
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [chartId, setChartId] = useState("");
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");
  const charts = useQuery({
    queryKey: ["admin", "size-charts"],
    queryFn: listSizeCharts,
  });
  const detail = useQuery({
    queryKey: ["admin", "size-charts", "detail", chartId, revision],
    queryFn: () => getSizeChart(chartId),
    enabled: Boolean(chartId),
  });
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  async function removeChart() {
    if (!detail.data || deleting) return;
    setDeleting(true); setDeleteError("");
    try {
      await deleteSizeChart(detail.data);
      setConfirmDelete(false); setChartId(""); setRevision((value) => value + 1);
      setNotice("Xóa bảng size thành công.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "size-charts"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "product-options"] }),
      ]);
    } catch (error) { setDeleteError(getAdminErrorMessage(error)); void detail.refetch(); }
    finally { setDeleting(false); }
  }
  return (
    <section className="admin-page admin-size-charts-page">
      <div className="admin-breadcrumb">
        For Her / Sản phẩm & kho / Bảng size
      </div>
      <header className="admin-product-page-heading">
        <div>
          <h1>Bảng hướng dẫn size</h1>
          <p>Quản lý số đo theo sản phẩm và danh mục.</p>
        </div>
        <Link
          className="admin-product-new-button size-chart-codes-link"
          to="/admin/sizes/catalog"
        >
          Quản lý mã size
        </Link>
      </header>
      <div className="size-chart-toolbar">
        <AdminSelect
          searchable
          id="chart-existing"
          ariaLabel="Chọn bảng để sửa"
          value={chartId}
          options={[
            { value: "", label: "Tạo bảng size mới" },
            ...(charts.data ?? []).map((chart) => ({
              value: chart.id,
              label: chart.name,
            })),
          ]}
          onChange={(value) => {
            setChartId(value);
            setNotice("");
          }}
        />
        <button
          type="button"
          onClick={() => {
            setChartId("");
            setRevision((value) => value + 1);
          }}
        >
          ＋ Tạo bảng mới
        </button>
        {chartId && detail.data && <button type="button" className="size-chart-delete-button"
          onClick={() => { setDeleteError(""); setConfirmDelete(true); }}>Xóa bảng size</button>}
      </div>
      {charts.isError ? <AdminToast type="error" title={getAdminErrorMessage(charts.error)}
        onRetry={() => void charts.refetch()} />
        : notice && <AdminToast title={notice} onClose={() => setNotice("")} />}
      {chartId && detail.isPending ? (
        <p>Đang tải bảng size...</p>
      ) : chartId && detail.isError ? (
        <AdminToast type="error" title={getAdminErrorMessage(detail.error)}
          onRetry={() => void detail.refetch()} />
      ) : (
        <SizeChartEditor
          key={chartId + "-" + revision + "-" + (detail.data?.version ?? "new")}
          chart={chartId ? detail.data : undefined}
          onCancel={() => {
            setChartId("");
            setRevision((value) => value + 1);
          }}
          onSaved={(chart) => {
            setNotice("Lưu bảng size thành công.");
            setChartId(chart.id);
            setRevision((value) => value + 1);
          }}
        />
      )}
      {confirmDelete && detail.data && <AccountDialog title="Xóa bảng size" onClose={() => setConfirmDelete(false)} busy={deleting}>
        <div className="account-editor"><p>Bạn muốn xóa bảng <strong>{detail.data.name}</strong> cùng các số đo? Chỉ xóa được bảng chưa liên kết sản phẩm hoặc danh mục.</p>
          {deleteError && <p className="account-form-error" role="alert">{deleteError}</p>}
          <footer><button type="button" disabled={deleting} onClick={() => setConfirmDelete(false)}>Hủy</button><button type="button" className="is-danger-solid" disabled={deleting} onClick={() => void removeChart()}>{deleting ? "Đang xóa..." : "Xóa bảng size"}</button></footer>
        </div>
      </AccountDialog>}
    </section>
  );
}
