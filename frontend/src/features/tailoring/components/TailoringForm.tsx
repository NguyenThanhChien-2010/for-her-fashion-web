import { useCallback, useState } from "react";
import { SuccessDialog } from "@/shared/components/SuccessDialog";
import { AdminSelect } from "@/features/admin/components/shared/AdminSelect";
import { Link } from "react-router-dom";
import type { AuthAccount } from "@/features/auth/model/auth.session";
import { MAX_IMAGES_PER_KIND, useTailoringForm } from "../hooks/useTailoringForm";
import { basicMeasurements, fitLabels, imageLabels } from "../model/tailoring.constants";
import { MeasurementGuide } from "./MeasurementGuide";

export function TailoringForm({ user }: { user: AuthAccount | null }) {
  const [formKey, setFormKey] = useState(0);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return <>
    <RequestForm key={formKey} user={user} restoreFit={formKey === 0} onSuccess={() => {
      setFormKey(key => key + 1);
      setOpen(true);
    }} />
    <SuccessDialog open={open} onClose={close} durationMs={5000} icon="hanger"
      message="For Her đã nhận yêu cầu đặt may của bạn"
      title="Gửi yêu cầu đặt may thành công!" />
  </>;
}

function RequestForm({ user, restoreFit, onSuccess }: {
  user: AuthAccount | null; restoreFit: boolean; onSuccess: () => void;
}) {
  const {
    fit, setFit, fields, customer, files, counts, addImages, removeImage, error, busy, send,
  } = useTailoringForm(user, restoreFit, onSuccess);
  const [fabric, setFabric] = useState("");
  const [missingFabric, setMissingFabric] = useState(false);
  const [size, setSize] = useState("");
  const [measurements, setMeasurements] = useState<Record<string, string>>({});
  const hasMeasurements = Object.keys(basicMeasurements).some(name => !!measurements[name]);
  const bySize = fit === "STRAIGHT" && !!size;
  const [missingGarment, setMissingGarment] = useState(false);

  return (
      <form noValidate onSubmit={event => {
        const garment = event.currentTarget.elements.namedItem("garmentType");
        if (garment instanceof HTMLInputElement && !garment.value.trim()) {
          event.preventDefault();
          setMissingGarment(true);
          garment.focus();
          return;
        }
        const quantity = event.currentTarget.elements.namedItem("quantity");
        if (quantity instanceof HTMLInputElement && !quantity.reportValidity()) {
          event.preventDefault();
          return;
        }
        if (!fabric) {
          event.preventDefault();
          setMissingFabric(true);
          event.currentTarget.querySelector<HTMLButtonElement>('[aria-controls="tailoring-fabric-listbox"]')?.focus();
          return;
        }
        if (!event.currentTarget.reportValidity()) {
          event.preventDefault();
          return;
        }
        void send(event);
      }} data-fit={fit ?? "UNSELECTED"}>
        <fieldset disabled={busy}>
          <legend>01 <span>Chọn kiểu may</span></legend>
          <div className="atelier-options">
            {(["STRAIGHT", "FITTED", "PANTS"] as const).map(value => (
              <button key={value} type="button" aria-pressed={fit === value} onClick={() => {
                if (fit !== value) setMissingGarment(false);
                setFit(value);
              }}>
                <strong>
                  {fitLabels[value]}
                  {fit === value && (
                    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20">
                      <circle cx="10" cy="10" r="10" fill="currentColor" />
                      <path d="M5.5 10.2 8.5 13.2 14.6 7" fill="none" stroke="white"
                        strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </strong>
              </button>
            ))}
          </div>
          {!customer && <div className="atelier-login">
            {user ? "Chỉ tài khoản khách hàng mới có thể gửi yêu cầu đặt may." : <>
              <p>Đăng nhập để nhập số đo, gửi mẫu và nhận báo giá từ For Her.</p>
              <Link className="atelier-action" to="/account" state={{ from: "/tailoring", fit }}>Đăng nhập để đặt may</Link>
            </>}
          </div>}
          {fit && <fieldset className="atelier-fields atelier-garment" disabled={!customer}>
            <div className="atelier-garment-type">
              <label>Trang phục <span className="atelier-required" aria-hidden="true">*</span>
                <input name="garmentType" key={fit === "PANTS" ? "pants" : "other"}
                  aria-invalid={missingGarment} aria-describedby={missingGarment ? "garment-error" : undefined}
                  onChange={event => { if (event.target.value.trim()) setMissingGarment(false); }}
                  autoComplete="off" required pattern=".*\S.*" maxLength={150} placeholder="Nhập trang phục bạn muốn may" />
              </label>
              {missingGarment && <p id="garment-error" role="alert">Vui lòng nhập trang phục bạn muốn may.</p>}
              {fabric === "SHOP" && (
                <Link className="atelier-fabric-button" to="/products?category=tiem-vai-minh-minh"
                  target="_blank" rel="noopener noreferrer" aria-label="Xem vải tại Tiệm Vải Minh Minh (mở tab mới)">
                  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" stroke="white" strokeWidth="1">
                    <rect x="3" y="2" width="8" height="20" rx="2" fill="#cba882" transform="rotate(78 7 18)" />
                    <rect x="3" y="2" width="8" height="20" rx="2" fill="#df9d9f" transform="rotate(39 7 18)" />
                    <rect x="3" y="2" width="8" height="20" rx="2" fill="var(--atelier-wine)" />
                    <path d="M5 6h4m-4 3h4" opacity=".55" />
                    <circle cx="7" cy="18" r="1.3" fill="white" stroke="none" />
                  </svg>
                  Xem vải
                  <svg className="atelier-fabric-arrow" width="16" height="16" viewBox="0 0 16 16"
                    fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 12 12 4M4.5 4H12v7.5" />
                  </svg>
                </Link>
              )}
            </div>
            <label>Số lượng <span className="atelier-required" aria-hidden="true">*</span><input name="quantity" type="number" min="1" defaultValue="1" required /></label>
            <div className="atelier-select">
              Nguồn vải <span className="atelier-required" aria-hidden="true">*</span>
              <input type="hidden" name="fabricSource" value={fabric} />
              <AdminSelect id="tailoring-fabric" ariaLabel="Nguồn vải" portal disabled={!customer || busy}
                value={fabric} onChange={value => { setFabric(value); setMissingFabric(!value); }}
                options={[{ value: "", label: "Chọn vải" }, { value: "SHOP", label: "Vải của tiệm" }, { value: "CUSTOMER", label: "Tôi có sẵn vải" }]} />
              {missingFabric && <p role="alert">Vui lòng chọn nguồn vải.</p>}
            </div>
          </fieldset>}
        </fieldset>
        <fieldset disabled={busy || !customer}>
          <legend>02 <span>Số đo của bạn</span></legend>
          {fields ? <>
          <p>{fit === "STRAIGHT" ? "Có thể chọn may theo size hoặc may theo số đo."
            : fit === "PANTS" ? "Điền đủ 3 số đo bên dưới. Lưu ý khi may quần là dáng freesize ạ." : "Đo sát cơ thể. Điền đủ các số đo bên dưới."}</p>
          <div className="atelier-fields atelier-measurements">
            {fit === "STRAIGHT" && <div className="atelier-size-picker">
              <span id="tailoring-size-label">Size</span>
              <input type="hidden" name="size" value={size} />
              <div className="atelier-size-buttons" role="group" aria-labelledby="tailoring-size-label">
                {["S", "M", "L", "XL", "XXL"].map(value => (
                  <button key={value} type="button" aria-pressed={size === value} disabled={hasMeasurements}
                    onClick={() => setSize(size === value ? "" : value)}>
                    {value}
                  </button>
                ))}
              </div>
            </div>}
            {Object.entries(fields).map(([name, label]) => (
              <label key={name}>{label} ({name === "weightKg" ? "kg" : "cm"})
                <input name={name} type="number" step="any" min="0.01" inputMode="decimal" disabled={bySize} required={!bySize}
                  value={measurements[name] ?? ""}
                  onChange={event => {
                    const value = event.currentTarget.value;
                    setMeasurements(previous => ({ ...previous, [name]: value }));
                    if (value && name in basicMeasurements) setSize("");
                  }} />
              </label>
            ))}
          </div>
          {(fit === "STRAIGHT" || fit === "FITTED") && <MeasurementGuide key={fit} fit={fit} />}
          </> : <p>Chọn kiểu may để xem các số đo cần nhập.</p>}
        </fieldset>
        <fieldset disabled={busy || !customer}>
          <legend>03 <span>Thông tin liên hệ</span></legend>
          <div className="atelier-fields atelier-contact">
            <label>Họ và tên <span className="atelier-required" aria-hidden="true">*</span><input name="fullName" autoComplete="name" required pattern=".*\S.*" maxLength={150} defaultValue={user?.fullName} /></label>
            <label>Số điện thoại <span className="atelier-required" aria-hidden="true">*</span><input name="phone" autoComplete="tel" type="tel" required pattern="[+]?[0-9]{9,15}" title="Nhập từ 9 đến 15 chữ số, có thể bắt đầu bằng dấu +" defaultValue={user?.phone} /></label>
            <label className="atelier-email">Email <span className="atelier-required" aria-hidden="true">*</span><input name="email" autoComplete="email" type="email" maxLength={191} required defaultValue={user?.email} /></label>
            <label className="atelier-half">Địa chỉ <span className="atelier-required" aria-hidden="true">*</span>
              <textarea name="address" autoComplete="street-address" rows={3} maxLength={500} required
                onInput={({ currentTarget }) => currentTarget.setCustomValidity(currentTarget.value.trim() ? "" : "Vui lòng nhập địa chỉ.")}
                placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố…" />
            </label>
            <label className="atelier-half">Ghi chú (tùy chọn)<textarea name="note" rows={3} maxLength={2000} placeholder="Màu sắc, chất liệu, dịp mặc hoặc chi tiết bạn yêu thích…" /></label>
            <div className="wide atelier-reference">
              {(["SAMPLE", "FABRIC"] as const).map(kind => (
                <div key={kind}>
                  <label className="atelier-upload">{imageLabels[kind]} <span className="atelier-required" aria-hidden="true">*</span>
                    <input type="file" multiple accept="image/jpeg,image/png" aria-required="true" disabled={counts[kind] >= MAX_IMAGES_PER_KIND}
                      title="Chọn ảnh" onChange={event => {
                      const selected = Array.from(event.target.files ?? []);
                      event.target.value = "";
                      if (selected.length) addImages(kind, selected);
                    }} />
                    <span>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M13 3H6a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-7" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <path d="m3.5 18 5-5 3.5 3.5 4-4 5 5M19 2v6m-3-3h6" />
                      </svg>
                    </span>
                  </label>
                  <small role="status">Đã chọn {counts[kind]}/{MAX_IMAGES_PER_KIND} ảnh</small>
                  {files.map((item, index) => item.kind === kind && (
                    <button className="atelier-file" key={index} type="button"
                      aria-label={`Xóa ${imageLabels[kind]} ${item.file.name}`} onClick={() => removeImage(index)}>
                      {item.file.name} <span aria-hidden="true">×</span>
                    </button>
                  ))}
                </div>
              ))}
              <small>JPG hoặc PNG, tối đa 5 MB mỗi ảnh.</small>
            </div>
          </div>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        {customer && <div className="atelier-actions">
          <button className="atelier-action" disabled={busy || !fit} type="submit">{busy ? "Đang gửi…" : "Gửi yêu cầu tư vấn"}</button>
          <Link className="atelier-action atelier-history-link" to="?view=history">Xem yêu cầu đã gửi</Link>
        </div>}
      </form>
  );
}
