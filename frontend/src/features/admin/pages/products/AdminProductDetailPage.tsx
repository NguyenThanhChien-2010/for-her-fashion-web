import { getAdminErrorMessage } from "../../api/shared/adminError";
import { AdminToast } from "../../components/shared/AdminToast";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { createAdminProduct, createAdminVariant, fetchAdminColors, fetchAdminProduct, fetchAdminSizeCharts, fetchAdminSizes, getConflictingProductId, setAdminVariantActive, updateAdminProduct, uploadProductImage } from "../../api/products/products.api";
import type { AdminProductImage, AdminProductVariant, ProductInput, ProductStatus } from "../../types/products/products.types";
import { fetchAdminCategories } from "../../api/products/categories.api";
import { AdminSelect } from "../../components/shared/AdminSelect";
import { ProductColorPicker } from "../../components/products/ProductColorPicker";
import { ProductSizePicker } from "../../components/products/ProductSizePicker";
import { ImageColorSelect } from "../../components/products/ImageColorSelect";
import { ImageSkuSelect } from "../../components/products/ImageSkuSelect";
import { parseProductCodes } from "../../lib/productCodes";

function ProductFieldIcon({ kind }: { kind: number }) {
  const paths = [
    "m12 3 9 5v8l-9 5-9-5V8Zm-9 5 9 5 9-5M12 13v8M7.5 5.5l9 5",
    "M3 3h7l11 11-7 7L3 10Zm4 4h.01",
    "m10 13 4-4M8 16l-2 2a3 3 0 0 1-4-4l5-5a3 3 0 0 1 4 0m2 6a3 3 0 0 0 4 0l5-5a3 3 0 0 0-4-4l-2 2",
    "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16",
    "M12 2v20m4-16H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H7",
    "m7 17 10-10M7 7h.01M17 17h.01M12 2l3 2 4 1 1 4 2 3-2 3-1 4-4 1-3 2-3-2-4-1-1-4-2-3 2-3 1-4 4-1Z",
    "M3 7V4h7l3 3h8v13H3Zm0 3h18",
    "m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5ZM20 2v4m-2-2h4",
  ];
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[kind]} /></svg>;
}

interface ProductFormState {
  name: string;
  slug: string;
  baseCode: string;
  categoryId: string;
  sizeChartId: string;
  price: string;
  discountPercent: string;
  status: ProductStatus;
  tag: "NONE" | "NEW" | "BEST_SELLER";
  description: string;
  productDetails: string;
}

const EMPTY_FORM: ProductFormState = {
  name: "",
  slug: "",
  baseCode: "",
  categoryId: "",
  sizeChartId: "",
  price: "",
  discountPercent: "0",
  status: "ACTIVE",
  tag: "NONE",
  description: "",
  productDetails: "",
};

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

function formatMoney(value: string): string {
  const number = Number(value.replace(/\D/g, ""));
  return Number.isFinite(number) && number > 0
    ? new Intl.NumberFormat("vi-VN").format(number)
    : "";
}

export function AdminProductDetailPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { productId } = useParams<{ productId: string }>();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const draftSource = useRef<{ id: string; version: number } | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [images, setImages] = useState<AdminProductImage[]>([]);
  const [selectedColorIds, setSelectedColorIds] = useState<string[]>([]);
  const [selectedSizeCodes, setSelectedSizeCodes] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [conflictId, setConflictId] = useState<string>();

  const optionsQuery = useQuery({
    queryKey: ["admin", "product-form-options"],
    queryFn: async () => {
      const [categories, colors, sizes, sizeCharts] = await Promise.all([
        fetchAdminCategories(),
        fetchAdminColors(),
        fetchAdminSizes(),
        fetchAdminSizeCharts(),
      ]);
      return { categories, colors, sizes, sizeCharts };
    },
  });

  const productQuery = useQuery({
    queryKey: ["admin", "product", productId],
    queryFn: () => fetchAdminProduct(productId!),
    enabled: Boolean(productId),
    refetchInterval: 30_000,
  });

  useEffect(() => {
    const product = productQuery.data;
    if (!product || draftSource.current?.id === product.id) return;
    // Stock refreshes must not replace edits or advance their optimistic version.
    draftSource.current = { id: product.id, version: product.version };
    // Older one-size products can already have separate KiotViet codes per color.
    const linked = product.variants.filter(v => v.sizeCode === "FREESIZE" && v.sourceQuantity != null);
    const extraCodes = product.additionalSkus ?? (linked.some(v => v.sku === product.baseCode)
      ? linked.filter(v => v.sku !== product.baseCode).map(v => v.sku) : []);
    setForm({
      name: product.name,
      slug: product.slug,
      baseCode: [product.baseCode, ...extraCodes].join(", "),
      categoryId: product.categoryId,
      sizeChartId: product.sizeChartId ?? "",
      price: String(product.price),
      discountPercent: String(product.discountPercent),
      status: product.status,
      tag: product.isNew
        ? "NEW"
        : product.isBestSeller
          ? "BEST_SELLER"
          : "NONE",
      description: product.description ?? "",
      productDetails: product.productDetails ?? "",
    });
    setImages(product.images);
    setSelectedColorIds([
      ...new Set(
        product.variants
          .filter((variant) => variant.isActive)
          .map((variant) => variant.colorId),
      ),
    ]);
    setSelectedSizeCodes([
      ...new Set(
        product.variants
          .filter((variant) => variant.isActive)
          .map((variant) => variant.sizeCode),
      ),
    ]);
  }, [productQuery.data]);

  useEffect(() => {
    if (!message) return;
    const timeout = window.setTimeout(() => setMessage(""), 2500);
    return () => window.clearTimeout(timeout);
  }, [message]);

  const options = optionsQuery.data;
  const existingVariants = useMemo(
    () => productQuery.data?.variants ?? [],
    [productQuery.data?.variants],
  );
  const variantByKey = useMemo(
    () =>
      new Map(
        existingVariants.map((variant) => [
          `${variant.colorId}:${variant.sizeCode}`,
          variant,
        ]),
      ),
    [existingVariants],
  );

  const codes = useMemo(() => parseProductCodes(form.baseCode), [form.baseCode]);
  // Ignore stale choices while editing the comma-separated list, without losing a selection mid-keystroke.
  const activeImages = useMemo(() => images.map(image => {
    const sku = image.sku?.trim();
    if (!sku || codes.length < 2 || !codes.includes(sku)) {
      return { ...image, sku: undefined, sizeCode: undefined };
    }
    // Only link a specific size when the SKU already identifies it or there is a single size.
    const linked = existingVariants.find(v => v.sku.toUpperCase() === sku && v.colorId === image.colorId);
    const size = linked?.sizeCode ?? (selectedSizeCodes.length === 1 ? selectedSizeCodes[0] : undefined);
    const sizeCode = size && selectedSizeCodes.includes(size) ? size : undefined;
    return { ...image, sku, sizeCode };
  }), [images, codes, existingVariants, selectedSizeCodes]);
  const imageSkus = useMemo(() => {
    const result = new Map<string, string>();
    for (const image of activeImages) {
      const size = image.sizeCode;
      if (image.sku?.trim() && size) result.set(`${image.colorId}:${size}`, image.sku.trim());
    }
    return result;
  }, [activeImages]);

  const variantRows = useMemo(
    () =>
      selectedColorIds.flatMap((colorId) =>
        selectedSizeCodes.map((sizeCode) => {
          const color = options?.colors.find((item) => item.id === colorId);
          const existing = variantByKey.get(`${colorId}:${sizeCode}`);
          const draftSku = imageSkus.get(`${colorId}:${sizeCode}`);
          const confirmed = existing?.syncStatus === "CONFIRMED" && existing.sourceQuantity != null &&
            (!draftSku || draftSku === existing.sku);
          return {
            colorId,
            colorName: color?.name ?? colorId,
            sizeCode,
            sku: draftSku ?? (confirmed || existing?.manualSku ? existing.sku : "Chờ đồng bộ"),
            stock: confirmed ? existing.sourceQuantity
              : existing?.syncStatus === "NEEDS_RECONCILIATION" ? "Cần đối chiếu" : "Chờ đồng bộ",
          };
        }),
      ),
    [options, selectedColorIds, selectedSizeCodes, variantByKey, imageSkus],
  );

  function updateForm<K extends keyof ProductFormState>(
    field: K,
    value: ProductFormState[K],
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleFiles(files: FileList | null) {
    if (!files?.length || isUploading) return;
    if (Array.from(files).some(file => !["image/jpeg", "image/png"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setError("Chỉ nhận ảnh JPG/PNG, tối đa 5 MB mỗi ảnh."); return;
    }
    setError("");
    setIsUploading(true);
    try {
      const uploaded: AdminProductImage[] = [];
      for (const file of Array.from(files)) {
        const result = await uploadProductImage(file);
        uploaded.push({
          fileId: result.id,
          colorId: null,
          sortOrder: images.length + uploaded.length,
          url: result.url,
        });
      }
      setImages((current) => [...current, ...uploaded]);
    } catch (uploadError) {
      setError(getAdminErrorMessage(uploadError));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function validate(): string | null {
    if (!form.name.trim()) return "Vui lòng nhập tên sản phẩm.";
    if (!codes.length) return "Vui lòng nhập mã sản phẩm gốc.";
    if (codes[0].length > 40 || codes.some(code => code.length > 80))
      return "Mã đầu tiên tối đa 40 ký tự, mỗi SKU tiếp theo tối đa 80 ký tự.";
    if (codes.length > 101) return "Chỉ được nhập tối đa 101 mã sản phẩm.";
    if (!form.slug.trim()) return "Vui lòng nhập đường dẫn sản phẩm.";
    if (!form.categoryId) return "Vui lòng chọn danh mục.";
    if (!Number.isInteger(Number(form.price)) || Number(form.price) < 1)
      return "Giá bán phải là số nguyên lớn hơn 0.";
    const discount = Number(form.discountPercent);
    if (!Number.isInteger(discount) || discount < 0 || discount > 100)
      return "Ưu đãi phải nằm trong khoảng 0–100%.";
    if (!selectedColorIds.length) return "Vui lòng chọn ít nhất một màu.";
    if (!selectedSizeCodes.length) return "Vui lòng chọn ít nhất một size.";
    if (images.some((image) => !image.colorId))
      return "Mỗi ảnh sản phẩm phải được gắn với một màu.";
    for (const [index, image] of activeImages.entries()) {
      const sku = image.sku?.trim();
      if (!sku) continue;
      const size = image.sizeCode;
      if (!selectedColorIds.includes(image.colorId!)) return `Chọn màu của ảnh ${index + 1} ở mục 4.`;
      if (!size) continue;
      const key = `${image.colorId}:${size}`;
      if (imageSkus.get(key) !== sku) return `Các ảnh cùng màu và size ${size} phải dùng chung SKU.`;
      if (existingVariants.some(v => v.sku.toUpperCase() === sku.toUpperCase() &&
          (v.colorId !== image.colorId || v.sizeCode !== size))) return `SKU ${sku} đã thuộc màu hoặc size khác.`;
    }
    if (new Set(imageSkus.values()).size !== imageSkus.size)
      return "Mỗi SKU chỉ được gắn với một tổ hợp màu và size.";
    for (const colorId of selectedColorIds) {
      if (images.filter((image) => image.colorId === colorId).length > 5)
        return "Mỗi màu chỉ được gắn tối đa 5 ảnh.";
    }
    return null;
  }


  async function syncVariants(
    savedProductId: string,
    variants: AdminProductVariant[],
  ) {
    const desired = new Set(
      selectedColorIds.flatMap((colorId) =>
        selectedSizeCodes.map((sizeCode) => `${colorId}:${sizeCode}`),
      ),
    );
    const existing = new Map(
      variants.map((variant) => [
        `${variant.colorId}:${variant.sizeCode}`,
        variant,
      ]),
    );

    for (const key of desired) {
      const variant = existing.get(key);
      // Explicit SKUs were saved in the same transaction as the product images.
      if (imageSkus.has(key) && !variant) continue;
      if (!variant) {
        const [colorId, sizeCode] = key.split(":");
        await createAdminVariant(savedProductId, colorId, sizeCode);
      } else if (!variant.isActive) {
        await setAdminVariantActive(variant, true);
      }
    }

    for (const variant of variants) {
      const key = `${variant.colorId}:${variant.sizeCode}`;
      if (variant.isActive && !desired.has(key)) {
        await setAdminVariantActive(variant, false);
      }
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setConflictId(undefined);
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    const input: ProductInput = {
      name: form.name.trim(),
      slug: form.slug.trim(),
      baseCode: codes[0],
      additionalSkus: codes.slice(1),
      categoryId: form.categoryId,
      sizeChartId: form.sizeChartId || null,
      price: Number(form.price),
      discountPercent: Number(form.discountPercent),
      isNew: form.tag === "NEW",
      isBestSeller: form.tag === "BEST_SELLER",
      description: form.description,
      productDetails: form.productDetails,
      images: activeImages.map((image) => ({
        fileId: image.fileId,
        colorId: image.colorId!,
        ...(image.sku && { sku: image.sku, sizeCode: image.sizeCode }),
      })),
      status: form.status,
    };

    setError("");
    setIsSaving(true);
    try {
      const saved = productId
        ? await updateAdminProduct(productId, draftSource.current?.version ?? productQuery.data!.version, input)
        : await createAdminProduct(input);
      const latest = imageSkus.size ? await fetchAdminProduct(saved.id) : null;
      await syncVariants(saved.id, latest?.variants ?? existingVariants);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["home"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["product-detail"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
      ]);
      if (productId) {
        draftSource.current = null;
        await productQuery.refetch();
      } else {
        navigate(`/admin/products/${saved.id}/edit`, { replace: true });
      }
      setMessage(
        productId
          ? "Đã cập nhật sản phẩm thành công."
          : "Đã thêm sản phẩm thành công.",
      );
    } catch (saveError) {
      setConflictId(getConflictingProductId(saveError));
      setError(getAdminErrorMessage(saveError));
      if (productId) await productQuery.refetch();
    } finally {
      setIsSaving(false);
    }
  }

  function resetForCreate() {
    draftSource.current = null;
    navigate("/admin/products/new");
    setForm({
      ...EMPTY_FORM,
      categoryId: "",
    });
    setImages([]);
    setSelectedColorIds([]);
    setSelectedSizeCodes([]);
    setError("");
  }

  if (optionsQuery.isLoading || (productId && productQuery.isLoading)) {
    return (
      <div className="admin-product-loading">Đang tải dữ liệu sản phẩm...</div>
    );
  }

  if (optionsQuery.isError || (productQuery.isError && !productQuery.data)) {
    return (
      <div className="admin-product-error">
        {getAdminErrorMessage(optionsQuery.error ?? productQuery.error)}
      </div>
    );
  }

  return (
    <section className="admin-page admin-product-detail-page">
      <div className="admin-breadcrumb">For Her / Sản phẩm & kho</div>
      <div className="admin-product-page-heading">
        <div>
          <h1>{productId ? "Sửa sản phẩm" : "Thêm sản phẩm"}</h1>
          <p>
            Tồn kho tự động đồng bộ từ KiotViet theo SKU của từng màu và size.
          </p>
        </div>
        <div className="admin-product-heading-buttons">
          <button type="button" className="admin-product-back-button" onClick={() => navigate("/admin/products")}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m10 6-6 6 6 6M4 12h16" />
            </svg>
            Quay lại
          </button>
          {productId && (
            <button type="button" className="admin-product-new-button" onClick={resetForCreate}>
              + Thêm sản phẩm mới
            </button>
          )}
        </div>
      </div>

      <form className="admin-product-form" onSubmit={handleSubmit}>
        {error ? <AdminToast type="error" title={error} editProductId={conflictId}
          description={conflictId ? "Mở trong tab mới để giữ lại nội dung đang nhập." : undefined}
          onClose={() => { setError(""); setConflictId(undefined); }} />
          : message && <AdminToast title={message} onClose={() => setMessage("")} />}

        <div className="admin-product-card">
          <h2>Thông tin sản phẩm</h2>

          <fieldset>
            <legend>1. Thông tin chung</legend>
            <div className="admin-product-grid admin-product-grid--general">
              <label>
                <span className="product-field-title"><ProductFieldIcon kind={0} />Tên sản phẩm<span className="admin-product-required-mark" aria-hidden="true"> *</span></span>
                <input
                  placeholder="Nhập tên sản phẩm..."
                  value={form.name}
                  onChange={(event) => {
                    updateForm("name", event.target.value);
                    updateForm("slug", slugify(event.target.value));
                  }}
                />
              </label>
              <label>
                <span className="product-field-title"><ProductFieldIcon kind={1} />Mã sản phẩm gốc<span className="admin-product-required-mark" aria-hidden="true"> *</span></span>
                <input
                  placeholder="Nhập mã gốc"
                  value={form.baseCode}
                  onChange={(event) =>
                    updateForm("baseCode", event.target.value.toUpperCase())
                  }
                />
              </label>
              <label>
                <span className="product-field-title"><ProductFieldIcon kind={2} />Đường dẫn (slug)<span className="admin-product-required-mark" aria-hidden="true"> *</span></span>
                <span className="product-control-group">
                  <span className="product-control-prefix">/products/</span>
                <input
                  placeholder="Tự tạo theo tên sản phẩm"
                  value={form.slug}
                  onChange={(event) => {
                    updateForm("slug", slugify(event.target.value));
                  }}
                />
                  
                </span>
              </label>
              <div className={`admin-product-select-field product-status-field is-${form.status.toLowerCase()}`}>
                <span className="product-field-title"><ProductFieldIcon kind={3} />Trạng thái<span className="admin-product-required-mark" aria-hidden="true"> *</span></span>
                <AdminSelect
                  id="admin-product-status"
                  ariaLabel="Trạng thái sản phẩm"
                  value={form.status}
                  onChange={(value) => updateForm("status", value)}
                  options={[
                    { value: "ACTIVE", label: "Đang kinh doanh" },
                    { value: "HIDDEN", label: "Ẩn" },
                    { value: "DISCONTINUED", label: "Ngừng kinh doanh" },
                  ]}
                />
              </div>
              <label>
                <span className="product-field-title"><ProductFieldIcon kind={4} />Giá bán (đ)<span className="admin-product-required-mark" aria-hidden="true"> *</span></span>
                <span className="product-control-group">
                  
                <input
                  placeholder="Nhập giá bán..."
                  inputMode="numeric"
                  value={formatMoney(form.price)}
                  onChange={(event) =>
                    updateForm("price", event.target.value.replace(/\D/g, ""))
                  }
                />
                  <span className="product-control-unit">VND</span>
                </span>
              </label>
              <label>
                <span className="product-field-title"><ProductFieldIcon kind={5} />Ưu đãi (%)</span>
                <span className="product-control-group">
                  
                <input
                  placeholder="0"
                  type="number"
                  min="0"
                  max="100"
                  value={form.discountPercent}
                  onChange={(event) =>
                    updateForm("discountPercent", event.target.value)
                  }
                />
                  <span className="product-control-unit">%</span>
                </span>
              </label>
              <div className="admin-product-select-field">
                <span className="product-field-title"><ProductFieldIcon kind={6} />Danh mục<span className="admin-product-required-mark" aria-hidden="true"> *</span></span>
                <AdminSelect
                  id="admin-product-category"
                  ariaLabel="Danh mục sản phẩm"
                  value={form.categoryId}
                  onChange={(value) => updateForm("categoryId", value)}
                  options={[
                    { value: "", label: "Chọn danh mục" },
                    ...(options?.categories ?? []).map(category => ({ value: category.id, label: category.name })),
                  ]}
                />
              </div>
              <div className="admin-product-select-field">
                <span className="product-field-title"><ProductFieldIcon kind={7} />Nhãn dán</span>
                <AdminSelect
                  id="admin-product-tag"
                  ariaLabel="Nhãn dán sản phẩm"
                  value={form.tag}
                  onChange={(value) => updateForm("tag", value)}
                  options={[
                    { value: "NONE", label: "Không có" },
                    { value: "NEW", label: "New" },
                    { value: "BEST_SELLER", label: "Best Seller" },
                  ]}
                />
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>2. Ảnh sản phẩm</legend>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png"
              multiple
              hidden
              onChange={(event) => void handleFiles(event.target.files)}
            />
            <div className="admin-product-images">
              <button
                type="button"
                className="admin-product-upload"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={event => { event.preventDefault(); event.currentTarget.classList.add("is-dragging"); }}
                onDragLeave={event => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) event.currentTarget.classList.remove("is-dragging");
                }}
                onDrop={event => {
                  event.preventDefault();
                  event.currentTarget.classList.remove("is-dragging");
                  void handleFiles(event.dataTransfer.files);
                }}
              >
                <span className="admin-product-upload-icon" aria-hidden="true">
                  <svg viewBox="0 0 32 32"><path d="M10 22H8a6 6 0 0 1-1-12 9 9 0 0 1 17-1 6 6 0 0 1 3 10M15 16h13v12H15Z"/><path d="m16 26 4-5 3 3 4-4M19 19h.01"/></svg>
                </span>
                <strong>{isUploading ? "Đang tải..." : "Tải ảnh lên"}</strong>
                <span className="admin-product-upload-hint">Kéo thả hoặc chọn file · JPG, PNG (tối đa 5 MB)</span>
                <span className="admin-product-upload-action">＋ Chọn ảnh</span>
              </button>
              {images.map((image, index) => (
                <article
                  key={image.fileId}
                  className="admin-product-image-card"
                >
                  <div className="admin-product-image-preview">
                  <img
                    src={resolveAssetUrl(image.url)}
                    alt={`Ảnh sản phẩm ${index + 1}`}
                    draggable={false}
                  />
                  {index === 0 && <span className="admin-product-cover-badge">★ Ảnh bìa</span>}
                  <button type="button" className="admin-product-image-delete"
                    aria-label={`Xóa ảnh ${index + 1}`}
                    onClick={() => setImages(current => current.filter((_, itemIndex) => itemIndex !== index))}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/></svg>
                  </button>
                  </div>
                  <ImageColorSelect colors={options?.colors ?? []} value={image.colorId ?? ""}
                    preferredIds={selectedColorIds} label={`Màu của ảnh ${index+1}`}
                    onChange={colorId=>setImages(current=>current.map((item,itemIndex)=>
                      itemIndex === index && item.colorId !== colorId
                        ? { ...item, colorId, sku: item.colorId ? undefined : item.sku, sizeCode: undefined } : item))}/>
                  <ImageSkuSelect image={image} index={index} codes={codes}
                    disabled={isSaving}
                    onChange={sku => {
                      setImages(current => current.map((item, i) =>
                        i === index ? { ...item, sku, sizeCode: undefined } : item));
                      if (sku.trim() && image.colorId && !selectedColorIds.includes(image.colorId))
                        setSelectedColorIds(current => [...current, image.colorId!]);
                    }} />
                </article>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>3. Mô tả và hướng dẫn size</legend>
            <div className="admin-product-grid admin-product-grid--description">
              <label>
                <span>Mô tả sản phẩm</span>
                <textarea
                  rows={5}
                  value={form.description}
                  onChange={(event) =>
                    updateForm("description", event.target.value)
                  }
                />
              </label>
              <label>
                <span>Chi tiết sản phẩm</span>
                <textarea
                  rows={5}
                  value={form.productDetails}
                  onChange={(event) =>
                    updateForm("productDetails", event.target.value)
                  }
                />
              </label>
              <div className="admin-product-select-field admin-product-size-chart-field">
                <span>Bảng hướng dẫn size</span>
                <AdminSelect
                  id="admin-product-size-chart"
                  searchable
                  ariaLabel="Bảng hướng dẫn size"
                  value={form.sizeChartId}
                  onChange={(value) => updateForm("sizeChartId", value)}
                  options={[
                    { value: "", label: "Chọn bảng size" },
                    ...(options?.sizeCharts ?? []).map((chart) => ({
                      value: chart.id,
                      label: chart.name,
                    })),
                  ]}
                />
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend>4. Màu sắc, size và biến thể</legend>
            <div className="admin-product-option-row">
              <ProductColorPicker colors={options?.colors ?? []} selected={selectedColorIds}
                onChange={setSelectedColorIds} onCreated={() => optionsQuery.refetch()} />
              <ProductSizePicker sizes={options?.sizes ?? []} selected={selectedSizeCodes}
                onChange={setSelectedSizeCodes} onCreated={() => optionsQuery.refetch()} />
            </div>

            <div className="admin-product-variant-table-wrap">
              <table className="admin-product-variant-table">
                <thead>
                  <tr>
                    <th>Màu</th>
                    <th>Size</th>
                    <th>SKU KiotViet</th>
                    <th>Tồn KiotViet</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {variantRows.length ? (
                    variantRows.map((row) => (
                      <tr key={`${row.colorId}-${row.sizeCode}`}>
                        <td data-label="Màu">{row.colorName}</td>
                        <td data-label="Size">{row.sizeCode}</td>
                        <td data-label="SKU KiotViet">
                          <strong>{row.sku}</strong>
                        </td>
                        <td data-label="Tồn KiotViet">{row.stock}</td>
                        <td data-label="Trạng thái">Đang bán</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="admin-product-empty-row">
                        Chọn màu và size để tạo biến thể.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </fieldset>

          <div className="admin-product-actions">
            <button type="submit" disabled={isSaving || isUploading}>
              {isSaving ? "Đang lưu..." : "Lưu sản phẩm"}
            </button>
            <span>
              SKU và tồn kho tự cập nhật từ KiotViet khi khớp sản phẩm, màu và size.
            </span>
          </div>
        </div>
      </form>
    </section>
  );
}
