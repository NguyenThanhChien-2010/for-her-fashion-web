import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type SyntheticEvent,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { BANNER_POSITIONS, BANNER_POSITION_LABELS, createBanner, deleteBanner, fetchAdminBanners, getBannerErrorMessage, updateBanner, uploadBannerImage } from "../../api/content/banners.api";
import type { AdminBanner, BannerInput, BannerPosition } from "../../types/content/banners.types";
import { AdminToast } from "../../components/shared/AdminToast";
import { CroppedBannerImage } from "@/features/home/components/CroppedBannerImage";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { AdminSelect } from "../../components/shared/AdminSelect";

type PositionFilter = "ALL" | BannerPosition;

interface BannerFormModalProps {
  initialPosition: BannerPosition | "";
  banner: AdminBanner | null;
  banners: AdminBanner[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

const ratios = { HOME_HERO: "2.2", HOME_AO_DAI: "1.5", HOME_BLOG: "2.05", ABOUT: "4 / 3" };

const icons = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  list: "M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12",
  edit: "m15 5 4 4M4 20l4-1L21 6l-3-3L5 16z",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  expand: "M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5",
  link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
  plus: "M12 4v16M4 12h16",
};

function BannerIcon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      className="banner-icon"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}

function BannerDialog({
  title,
  children,
  onClose,
  busy,
  variant,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  variant: "editor" | "preview" | "delete";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={`banner-dialog banner-dialog--${variant}`}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div>
        <header className="admin-modal-header">
          <h2>{title}</h2>
          <button
            className="admin-modal-close"
            type="button"
            disabled={busy}
            aria-label="Đóng"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

function bannerLabel(banner: AdminBanner) {
  return `${BANNER_POSITION_LABELS[banner.position]} · ${String(banner.sortOrder + 1).padStart(2, "0")}`;
}

function BannerPicture({ banner }: { banner: AdminBanner }) {
  return (
    <span
      className="banner-picture"
      style={{ aspectRatio: ratios[banner.position] }}
    >
      <CroppedBannerImage
        banner={banner}
        alt={bannerLabel(banner)}
        loading="lazy"
      />
    </span>
  );
}

function UploadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="m4 17 4.5-4.5 3.5 3.5 2.5-2.5L20 19" />
    </svg>
  );
}

interface BannerCropperHandle {
  getCropState: () => BannerCropState;
}

interface BannerCropperProps {
  position: BannerPosition | "";
  imageUrl: string;
  initialCrop: BannerCropState;
}

interface CropPoint {
  x: number;
  y: number;
}

interface BannerCropState {
  cropX: number;
  cropY: number;
  cropZoom: number;
}

const BannerCropper = forwardRef<BannerCropperHandle, BannerCropperProps>(
  function BannerCropper({ imageUrl, initialCrop, position }, ref) {
    const initialCropX = Number.isFinite(initialCrop.cropX)
      ? Math.min(1, Math.max(0, initialCrop.cropX))
      : 0.5;
    const initialCropY = Number.isFinite(initialCrop.cropY)
      ? Math.min(1, Math.max(0, initialCrop.cropY))
      : 0.5;
    const initialCropZoom = Number.isFinite(initialCrop.cropZoom)
      ? Math.min(3, Math.max(1, initialCrop.cropZoom))
      : 1;
    const frameRef = useRef<HTMLDivElement>(null);
    const imageRef = useRef<HTMLImageElement>(null);
    const dragStart = useRef<CropPoint | null>(null);
    const dragOrigin = useRef<CropPoint>({ x: 0, y: 0 });
    const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
    const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
    const [offset, setOffset] = useState<CropPoint>({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(initialCropZoom);
    const [isDragging, setIsDragging] = useState(false);

    useEffect(() => {
      const frame = frameRef.current;
      if (!frame) return;

      const updateSize = () =>
        setFrameSize({ width: frame.clientWidth, height: frame.clientHeight });
      updateSize();
      const observer = new ResizeObserver(updateSize);
      observer.observe(frame);
      return () => observer.disconnect();
    }, []);

    const baseScale =
      frameSize.width && frameSize.height && imageSize.width && imageSize.height
        ? Math.max(
            frameSize.width / imageSize.width,
            frameSize.height / imageSize.height,
          )
        : 1;

    function clampOffset(point: CropPoint, nextZoom = zoom): CropPoint {
      const displayWidth = imageSize.width * baseScale * nextZoom;
      const displayHeight = imageSize.height * baseScale * nextZoom;
      const maxX = Math.max(0, (displayWidth - frameSize.width) / 2);
      const maxY = Math.max(0, (displayHeight - frameSize.height) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, point.x)),
        y: Math.min(maxY, Math.max(-maxY, point.y)),
      };
    }

    function moveCrop(deltaX: number, deltaY: number) {
      setOffset((current) =>
        clampOffset({ x: current.x + deltaX, y: current.y + deltaY }),
      );
    }

    function startDrag(event: ReactPointerEvent<HTMLDivElement>) {
      if (event.button !== 0) return;
      dragStart.current = { x: event.clientX, y: event.clientY };
      dragOrigin.current = offset;
      setIsDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    function dragImage(event: ReactPointerEvent<HTMLDivElement>) {
      if (!dragStart.current) return;
      setOffset(
        clampOffset({
          x: dragOrigin.current.x + event.clientX - dragStart.current.x,
          y: dragOrigin.current.y + event.clientY - dragStart.current.y,
        }),
      );
    }

    function finishDrag(event: ReactPointerEvent<HTMLDivElement>) {
      dragStart.current = null;
      setIsDragging(false);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    }

    function resetCrop() {
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    }

    function handleCropKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
      const distance = event.shiftKey ? 20 : 6;
      const movement: Record<string, CropPoint> = {
        ArrowLeft: { x: -distance, y: 0 },
        ArrowRight: { x: distance, y: 0 },
        ArrowUp: { x: 0, y: -distance },
        ArrowDown: { x: 0, y: distance },
      };
      const delta = movement[event.key];
      if (!delta) return;
      event.preventDefault();
      moveCrop(delta.x, delta.y);
    }

    function handleImageLoad(event: SyntheticEvent<HTMLImageElement>) {
      const nextImageSize = {
        width: event.currentTarget.naturalWidth,
        height: event.currentTarget.naturalHeight,
      };
      setImageSize(nextImageSize);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          const frame = frameRef.current;
          if (!frame) return;
          const nextFrameSize = {
            width: frame.clientWidth,
            height: frame.clientHeight,
          };
          const nextBaseScale = Math.max(
            nextFrameSize.width / nextImageSize.width,
            nextFrameSize.height / nextImageSize.height,
          );
          const displayWidth =
            nextImageSize.width * nextBaseScale * initialCropZoom;
          const displayHeight =
            nextImageSize.height * nextBaseScale * initialCropZoom;
          const maxX = Math.max(0, (displayWidth - nextFrameSize.width) / 2);
          const maxY = Math.max(0, (displayHeight - nextFrameSize.height) / 2);

          setFrameSize(nextFrameSize);
          setOffset({
            x: Math.min(
              maxX,
              Math.max(-maxX, (0.5 - initialCropX) * displayWidth),
            ),
            y: Math.min(
              maxY,
              Math.max(-maxY, (0.5 - initialCropY) * displayHeight),
            ),
          });
        });
      });
    }

    useImperativeHandle(ref, () => ({
      getCropState: () => {
        if (!imageSize.width || !imageSize.height) {
          return {
            cropX: initialCropX,
            cropY: initialCropY,
            cropZoom: initialCropZoom,
          };
        }
        const scale = baseScale * zoom;
        const displayWidth = imageSize.width * scale;
        const displayHeight = imageSize.height * scale;
        const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
        return {
          cropX: Number(clamp01(0.5 - offset.x / displayWidth).toFixed(6)),
          cropY: Number(clamp01(0.5 - offset.y / displayHeight).toFixed(6)),
          cropZoom: Number(zoom.toFixed(4)),
        };
      },
    }));

    return (
      <div className="admin-banner-cropper">
        <div
          ref={frameRef}
          className={`admin-banner-crop-frame${isDragging ? " admin-banner-crop-frame--dragging" : ""}`}
          role="group"
          aria-label="Crop ảnh banner. Kéo ảnh hoặc dùng các phím mũi tên để điều chỉnh."
          style={{ aspectRatio: position ? ratios[position] : undefined }}
          tabIndex={0}
          onKeyDown={handleCropKeyDown}
          onPointerDown={startDrag}
          onPointerMove={dragImage}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
        >
          <img
            ref={imageRef}
            src={imageUrl}
            alt="Ảnh banner đang crop"
            draggable="false"
            style={{
              width: imageSize.width * baseScale,
              height: imageSize.height * baseScale,
              transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) scale(${zoom})`,
            }}
            onLoad={handleImageLoad}
          />
          <span className="admin-banner-crop-guide" aria-hidden="true" />
        </div>

        <div className="admin-banner-crop-controls">
          <span>Kéo ảnh để chọn vùng hiển thị</span>
          <label>
            <span>Thu phóng</span>
            <input
              type="range"
              min="1"
              max="3"
              step="0.01"
              value={zoom}
              aria-label="Thu phóng ảnh crop"
              onChange={(event) => {
                const nextZoom = Number(event.target.value);
                setZoom(nextZoom);
                setOffset((current) => clampOffset(current, nextZoom));
              }}
            />
          </label>
          <div className="admin-banner-crop-nudge" aria-label="Di chuyển ảnh">
            <button
              type="button"
              onClick={() => moveCrop(-10, 0)}
              aria-label="Dịch ảnh sang trái"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => moveCrop(0, -10)}
              aria-label="Dịch ảnh lên trên"
            >
              ↑
            </button>
            <button
              type="button"
              onClick={() => moveCrop(0, 10)}
              aria-label="Dịch ảnh xuống dưới"
            >
              ↓
            </button>
            <button
              type="button"
              onClick={() => moveCrop(10, 0)}
              aria-label="Dịch ảnh sang phải"
            >
              →
            </button>
          </div>
          <button
            className="admin-banner-crop-reset"
            type="button"
            onClick={resetCrop}
          >
            Đặt lại
          </button>
        </div>
      </div>
    );
  },
);

function BannerFormModal({
  initialPosition,
  banner,
  banners,
  onClose,
  onSaved,
}: BannerFormModalProps) {
  const cropperRef = useRef<BannerCropperHandle>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [position, setPosition] = useState<BannerPosition | "">(
    banner?.position ?? initialPosition,
  );
  function nextOrder(target: BannerPosition | "") {
    const orders = banners.filter(item => item.position === target && item.id !== banner?.id)
      .map(item => item.sortOrder + 1);
    return String(Math.max(0, ...orders) + 1);
  }
  const [displayOrder, setDisplayOrder] = useState(
    () => banner ? String(banner.sortOrder + 1) : nextOrder(initialPosition),
  );
  const [linkUrl, setLinkUrl] = useState(banner?.linkUrl ?? "");
  const supportsLink = position === "HOME_HERO" || position === "HOME_AO_DAI";
  const [caption, setCaption] = useState(banner?.position === "ABOUT" ? banner.buttonText ?? "" : "");
  const [isActive, setIsActive] = useState(banner?.isActive ?? true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [formError, setFormError] = useState("");
  const [displayOrderError, setDisplayOrderError] = useState("");
  const previewUrl = useMemo(
    () =>
      imageFile
        ? URL.createObjectURL(imageFile)
        : banner
          ? resolveAssetUrl(banner.imageUrl)
          : "",
    [banner, imageFile],
  );
  const isDisplayOrderDuplicated = useMemo(() => {
    const order = Number(displayOrder);
    if (!displayOrder || !Number.isInteger(order) || order < 1) return false;

    return banners.some(
      (item) =>
        item.id !== banner?.id &&
        item.position === position &&
        item.sortOrder + 1 === order,
    );
  }, [banner?.id, banners, displayOrder, position]);

  useEffect(() => {
    return () => {
      if (imageFile) URL.revokeObjectURL(previewUrl);
    };
  }, [imageFile, previewUrl]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!position) throw new Error("Vui lòng chọn vị trí hiển thị.");
      let fileId: string | undefined;
      if (imageFile) {
        fileId = (await uploadBannerImage(imageFile)).id;
      }
      const cropState = cropperRef.current?.getCropState() ?? {
        cropX: banner?.cropX ?? 0.5,
        cropY: banner?.cropY ?? 0.5,
        cropZoom: banner?.cropZoom ?? 1,
      };

      const input: BannerInput = {
        ...(fileId ? { fileId } : {}),
        buttonText: position === "ABOUT" ? caption.trim() || null : banner?.position === "ABOUT" ? null : banner?.buttonText ?? null,
        ...(position === "HOME_BLOG" ? {} : { linkUrl: supportsLink ? linkUrl.trim() || null : null }),
        position,
        sortOrder: Number(displayOrder) - 1,
        isActive,
        ...cropState,
      };
      return banner ? updateBanner(banner.id, input) : createBanner(input);
    },
    onSuccess: onSaved,
    onError: (error) => setFormError(getBannerErrorMessage(error)),
  });

  function chooseFile(file?: File) {
    setFormError("");
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setFormError("Ảnh banner chỉ hỗ trợ định dạng JPG hoặc PNG.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError("Ảnh banner không được vượt quá 5 MB.");
      return;
    }
    setImageFile(file);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setDisplayOrderError("");
    if (!position) {
      setFormError("Vui lòng chọn vị trí hiển thị.");
      return;
    }
    if (!banner && !imageFile) {
      setFormError("Vui lòng chọn ảnh banner.");
      return;
    }
    if (!displayOrder || Number(displayOrder) < 1) {
      setFormError("Thứ tự hiển thị phải là số từ 1 trở lên.");
      return;
    }
    if (isDisplayOrderDuplicated) {
      const message = "Thứ tự này đã được sử dụng tại vị trí đã chọn.";
      setDisplayOrderError(message);
      setFormError(message);
      return;
    }
    saveMutation.mutate();
  }

  return (
    <BannerDialog
      variant="editor"
      title={banner ? "Chỉnh sửa banner" : "Thêm banner"}
      busy={saveMutation.isPending}
      onClose={onClose}
    >
      <form className="admin-banner-form" onSubmit={submit}>
        <div className="admin-image-picker">
          <label htmlFor="admin-banner-image">
            Ảnh banner {!banner && <b aria-hidden="true">*</b>}
          </label>
          <input
            ref={imageInputRef}
            id="admin-banner-image"
            type="file"
            accept="image/jpeg,image/png"
            onChange={(event) => chooseFile(event.target.files?.[0])}
          />
          <label
            className="admin-image-file-control"
            htmlFor="admin-banner-image"
          >
            <span className="admin-image-file-button">
              <UploadIcon />
              Chọn tệp
            </span>
            <span className="admin-image-file-name">
              {imageFile?.name ??
                (banner
                  ? "Đang dùng ảnh hiện tại"
                  : "Chưa có tệp nào được chọn")}
            </span>
          </label>
          <div className="admin-image-preview">
            {previewUrl ? (
              <BannerCropper
                position={position}
                key={`${previewUrl}-${position}`}
                ref={cropperRef}
                imageUrl={previewUrl}
                initialCrop={
                  !imageFile && banner
                    ? {
                        cropX: banner.cropX,
                        cropY: banner.cropY,
                        cropZoom: banner.cropZoom,
                      }
                    : { cropX: 0.5, cropY: 0.5, cropZoom: 1 }
                }
              />
            ) : (
              <label
                className="admin-image-picker-empty"
                htmlFor="admin-banner-image"
              >
                <ImageIcon />
                <strong>Chọn ảnh banner</strong>
                <span>JPG hoặc PNG · Tối đa 5 MB</span>
              </label>
            )}
          </div>
        </div>

        <div className="admin-form-grid">
          <div className="admin-form-field">
            <span>Vị trí hiển thị</span>
            <AdminSelect
              id="banner-position"
              value={position}
              ariaLabel="Vị trí hiển thị"
              options={[
                { value: "" as const, label: "Chọn vị trí hiển thị" },
                ...BANNER_POSITIONS.map((value) => ({
                  value,
                  label: BANNER_POSITION_LABELS[value],
                })),
              ]}
              onChange={(value) => {
                setPosition(value);
                setDisplayOrder(nextOrder(value));
                setDisplayOrderError("");
                setFormError("");
              }}
            />
          </div>
          <label className="admin-form-field">
            <span>Thứ tự hiển thị</span>
            <input
              type="number"
              min="1"
              step="1"
              value={displayOrder}
              inputMode="numeric"
              aria-invalid={Boolean(displayOrderError)}
              aria-describedby={
                displayOrderError ? "admin-banner-form-error" : undefined
              }
              onChange={(event) => {
                setDisplayOrder(event.target.value);
                setDisplayOrderError("");
                setFormError("");
              }}
              onBlur={() => {
                if (!displayOrder || Number(displayOrder) < 1) {
                  setDisplayOrder("1");
                }
              }}
            />
          </label>
        </div>

        {position === "ABOUT" ? (
          <label className="admin-form-field">
            <span>Chú thích ảnh (không bắt buộc)</span>
            <input type="text" maxLength={100} value={caption} placeholder="Nhập chú thích ảnh"
              onChange={(event) => setCaption(event.target.value)} />
          </label>
        ) : supportsLink && <label className="admin-form-field">
          <span>Liên kết (không bắt buộc)</span>
          <input
            type="text"
            maxLength={2048}
            value={linkUrl}
            placeholder="/products hoặc https://..."
            onChange={(event) => setLinkUrl(event.target.value)}
          />
        </label>}

        <label className="admin-banner-toggle-field">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
          />
          <span>
            <strong>{position === "ABOUT" ? "Hiển thị trên trang Giới thiệu" : "Hiển thị trên trang chủ"}</strong>
            <small>Có thể tắt banner mà không cần xóa.</small>
          </span>
        </label>

        {formError && (
          <p
            id="admin-banner-form-error"
            className="admin-form-error"
            role="alert"
          >
            {formError}
          </p>
        )}

        <footer className="admin-modal-footer">
          <button
            className="admin-secondary-button"
            type="button"
            onClick={onClose}
            disabled={saveMutation.isPending}
          >
            Hủy
          </button>
          <button
            className="admin-primary-button"
            type="submit"
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending ? "Đang lưu..." : "Lưu banner"}
          </button>
        </footer>
      </form>
    </BannerDialog>
  );
}

export function AdminBannersPage() {
  const queryClient = useQueryClient();
  const account = getAuthAccount();
  const [filter, setFilter] = useState<PositionFilter>("ALL");
  const positionsRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const group = positionsRef.current;
    const active = group?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if (!group || !active) return;

    const alignIndicator = () => {
      group.style.setProperty("--tab-x", `${active.offsetLeft}px`);
      group.style.setProperty("--tab-y", `${active.offsetTop}px`);
      group.style.setProperty("--tab-width", `${active.offsetWidth}px`);
      group.style.setProperty("--tab-height", `${active.offsetHeight}px`);
    };

    alignIndicator();
    const observer = new ResizeObserver(alignIndicator);
    observer.observe(group);
    group.querySelectorAll("button").forEach(button => observer.observe(button));
    return () => observer.disconnect();
  }, [filter]);
  const [formBanner, setFormBanner] = useState<
    AdminBanner | null | undefined
  >();
  const [deleteTarget, setDeleteTarget] = useState<AdminBanner | null>(null);
  const [actionError, setActionError] = useState("");

  const bannersQuery = useQuery({
    queryKey: ["admin", "banners"],
    queryFn: fetchAdminBanners,
  });
  const banners = useMemo(() => bannersQuery.data ?? [], [bannersQuery.data]);

  async function refreshBanners() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "banners"] }),
      queryClient.invalidateQueries({ queryKey: ["home"] }),
      queryClient.invalidateQueries({ queryKey: ["about", "banners"] }),
    ]);
  }

  const toggleMutation = useMutation({
    mutationFn: (banner: AdminBanner) =>
      updateBanner(banner.id, { isActive: !banner.isActive }),
    onSuccess: async (_, banner) => {
      setNotice(banner.isActive ? "Đã ẩn banner" : "Đã hiển thị banner");
      await refreshBanners();
    },
    onError: (error) => setActionError(getBannerErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteBanner,
    onSuccess: async () => {
      setDeleteTarget(null);
      setActionError("");
      setNotice("Đã xóa banner");
      await refreshBanners();
    },
    onError: (error) => setActionError(getBannerErrorMessage(error)),
  });

  const [status, setStatus] = useState<"ALL" | "ACTIVE" | "HIDDEN">("ALL");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [preview, setPreview] = useState<AdminBanner | null>(null);
  const [notice, setNotice] = useState("");
  const activeCount = banners.filter((item) => item.isActive).length;
  const groups = BANNER_POSITIONS.map((position) => ({
    position,
    items: banners.filter(
      (item) =>
        item.position === position &&
        (status === "ALL" || item.isActive === (status === "ACTIVE")),
    ),
  }));
  const visibleGroups = groups.filter(
    (group) =>
      group.items.length && (filter === "ALL" || group.position === filter),
  );
  const busy = toggleMutation.isPending || deleteMutation.isPending;

  return (
    <section className="admin-page banner-library">
      <p className="admin-breadcrumb">For Her / Nội dung</p>
      <div className="banner-heading">
        <div>
          <h1>Quản lý banner</h1>
          {bannersQuery.isSuccess && (
            <p>
              <span>{banners.length} banner</span>
              <span className="banner-live">{activeCount} đang hiển thị</span>
              <span className="banner-hidden">{banners.length - activeCount} đang ẩn</span>
            </p>
          )}
        </div>
        <button
          className="admin-primary-button"
          type="button"
          disabled={!bannersQuery.isSuccess || busy}
          onClick={() => setFormBanner(null)}
        >
          <BannerIcon name="plus" /> Thêm banner
        </button>
      </div>

      <div className="banner-tools">
        <div
          ref={positionsRef}
          className="banner-positions"
          role="group"
          aria-label="Vị trí banner"
        >
          {(["ALL", ...BANNER_POSITIONS] as const).map((position) => (
            <button
              key={position}
              type="button"
              aria-pressed={filter === position}
              onClick={() => setFilter(position)}
            >
              {position === "ALL"
                ? "Tất cả"
                : position === "HOME_HERO"
                  ? "Banner chính"
                  : BANNER_POSITION_LABELS[position]}
              <span>
                {groups.reduce(
                  (sum, group) =>
                    sum +
                    (position === "ALL" || group.position === position
                      ? group.items.length
                      : 0),
                  0,
                )}
              </span>
            </button>
          ))}
        </div>
        <AdminSelect
          id="banner-status-filter"
          value={status}
          ariaLabel="Lọc theo trạng thái"
          options={[
            { value: "ALL", label: "Tất cả trạng thái" },
            { value: "ACTIVE", label: "Đang hiển thị" },
            { value: "HIDDEN", label: "Đang ẩn" },
          ]}
          onChange={setStatus}
        />
        <div className="banner-views" role="group" aria-label="Kiểu hiển thị">
          {(["grid", "list"] as const).map((mode) => {
            const label = mode === "grid" ? "Dạng lưới" : "Dạng danh sách";
            return (
              <button
                key={mode}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={view === mode}
                onClick={() => setView(mode)}
              >
                <BannerIcon name={mode} />
              </button>
            );
          })}
        </div>
      </div>

      {notice && <AdminToast title={notice} onClose={() => setNotice("")} />}
      {actionError && !deleteTarget && (
        <AdminToast
          type="error"
          title={actionError}
          onClose={() => setActionError("")}
        />
      )}
      {bannersQuery.isPending && (
        <div className="banner-empty" role="status">
          Đang tải banner…
        </div>
      )}
      {bannersQuery.isError && (
        <div className="banner-empty" role="alert">
          Không thể tải danh sách banner.
          <button
            className="admin-secondary-button"
            type="button"
            onClick={() => bannersQuery.refetch()}
          >
            Thử lại
          </button>
        </div>
      )}
      {bannersQuery.isSuccess && !visibleGroups.length && (
        <div className="banner-empty" role="status">
          <ImageIcon />
          {banners.length ? (
            <>
              Không có banner phù hợp.
              <button
                className="admin-secondary-button"
                type="button"
                onClick={() => {
                  setFilter("ALL");
                  setStatus("ALL");
                }}
              >
                Xóa bộ lọc
              </button>
            </>
          ) : (
            "Chưa có banner. Chọn “Thêm banner” để tải ảnh đầu tiên."
          )}
        </div>
      )}

      {visibleGroups.map(({ position, items }) => (
        <section
          key={position}
          className="banner-group"
          aria-label={BANNER_POSITION_LABELS[position]}
        >
          <h2>
            {BANNER_POSITION_LABELS[position]} <span>{items.length}</span>
          </h2>
          <div
            className={`banner-items banner-items--${view}`}
            data-position={position}
          >
            {items.map((banner) => {
              const label = bannerLabel(banner);
              return (
                <article
                  className="banner-tile"
                  key={banner.id}
                  aria-label={label}
                >
                  <button
                    className="banner-media"
                    type="button"
                    aria-label={`Xem trước ${label}`}
                    onClick={() => setPreview(banner)}
                  >
                    <BannerPicture banner={banner} />
                    <span className="banner-order">
                      {String(banner.sortOrder + 1).padStart(2, "0")}
                    </span>
                    <span className="banner-expand">
                      <BannerIcon name="expand" />
                    </span>
                  </button>
                  <div className="banner-caption">
                    <strong>{label}</strong>
                    {banner.position === "ABOUT" ? <span>{banner.buttonText || "Chưa có chú thích"}</span> : banner.position !== "HOME_BLOG" && <span title={banner.linkUrl || undefined}>
                      <BannerIcon name="link" />
                      {banner.linkUrl || "Chưa gắn liên kết"}
                    </span>}
                  </div>
                  <div className="banner-actions">
                    <button
                      className="banner-switch"
                      type="button"
                      role="switch"
                      aria-checked={banner.isActive}
                      aria-label={`Hiển thị ${label}`}
                      disabled={busy}
                      onClick={() => {
                        setActionError("");
                        setNotice("");
                        toggleMutation.mutate(banner);
                      }}
                    >
                      <i />
                      {banner.isActive ? "Hiển thị" : "Đang ẩn"}
                    </button>
                    <button
                      type="button"
                      aria-label={`Sửa ${label}`}
                      disabled={busy}
                      onClick={() => setFormBanner(banner)}
                    >
                      <BannerIcon name="edit" /> Sửa
                    </button>
                    {account?.role === "ADMIN" && (
                      <button
                        className="banner-trash"
                        type="button"
                        title="Xóa banner"
                        aria-label={`Xóa ${label}`}
                        disabled={busy}
                        onClick={() => {
                          setActionError("");
                          setDeleteTarget(banner);
                        }}
                      >
                        <BannerIcon name="trash" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}

      {preview && (
        <BannerDialog
          title={bannerLabel(preview)}
          variant="preview"
          onClose={() => setPreview(null)}
        >
          <BannerPicture banner={preview} />
        </BannerDialog>
      )}
      {formBanner !== undefined && (
        <BannerFormModal
          initialPosition={filter === "ALL" ? "" : filter}
          banner={formBanner}
          banners={banners}
          onClose={() => setFormBanner(undefined)}
          onSaved={async () => {
            setFormBanner(undefined);
            setNotice(formBanner ? "Đã cập nhật banner" : "Đã thêm banner");
            setStatus("ALL");
            setFilter("ALL");
            await refreshBanners();
          }}
        />
      )}
      {deleteTarget && (
        <BannerDialog
          title="Xóa banner?"
          variant="delete"
          busy={busy}
          onClose={() => {
            setDeleteTarget(null);
            setActionError("");
          }}
        >
          <div className="banner-delete-body">
            <BannerPicture banner={deleteTarget} />
            <p>
              Bạn muốn xóa <strong>{bannerLabel(deleteTarget)}</strong>? Thao
              tác này không thể hoàn tác.
            </p>
            {actionError && (
              <p className="admin-form-error" role="alert">
                {actionError}
              </p>
            )}
            <footer className="admin-modal-footer">
              <button
                className="admin-secondary-button"
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setActionError("");
                }}
                disabled={busy}
              >
                Hủy
              </button>
              <button
                className="admin-danger-button"
                type="button"
                disabled={busy}
                onClick={() => deleteMutation.mutate(deleteTarget.id)}
              >
                {busy ? "Đang xóa…" : "Xóa banner"}
              </button>
            </footer>
          </div>
        </BannerDialog>
      )}
    </section>
  );
}
