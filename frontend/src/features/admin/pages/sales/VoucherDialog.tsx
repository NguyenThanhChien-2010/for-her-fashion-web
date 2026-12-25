import { useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@/shared/lib/formatCurrency";
import { AccountDialog } from "../../components/shared/AccountDialog";
import {
  createVoucher,
  updateVoucher,
  deleteVoucher,
  getVoucher,
  voucherError,
  voucherStatuses,
  type Voucher,
  type VoucherInput,
} from "../../api/sales/vouchers.api";

export type VoucherAction =
  | { mode: "create"; item?: never }
  | { mode: "view" | "edit" | "delete" | "toggle"; item: Voucher };
const titles = {
  create: "Tạo mã ưu đãi",
  edit: "Sửa mã ưu đãi",
  view: "Chi tiết mã ưu đãi",
  delete: "Xóa mã ưu đãi",
  toggle: "Thay đổi trạng thái",
};
const maxAmount = 999999999999;

// datetime-local has no zone. Always display and submit Vietnamese business time.
function localValue(utc: string) {
  return new Date(Date.parse(utc) + 7 * 3600000)
    .toISOString()
    .slice(0, 23)
    .replace(/\.000$/, "")
    .replace(/:00$/, "");
}
function toUTC(local: string) {
  return new Date(local + "+07:00").toISOString();
}
function fields(data: FormData): VoucherInput {
  return {
    code: String(data.get("code")).trim().toUpperCase(),
    percent: Number(data.get("percent")),
    maxDiscountAmount: Number(data.get("maxDiscountAmount")),
    minSubtotal: Number(data.get("minSubtotal")),
    startsAt: toUTC(String(data.get("startsAt"))),
    endsAt: toUTC(String(data.get("endsAt"))),
    isActive: data.has("isActive"),
  };
}
function Editor({ item }: Readonly<{ item?: Voucher }>) {
  return (
    <>
      <div className="voucher-grid">
        <label>
          Mã ưu đãi <em>*</em>
          <input
            name="code"
            defaultValue={item?.code}
            placeholder="VD: FORHER10"
            required
            maxLength={40}
            autoComplete="off"
            onInput={(e) => {
              e.currentTarget.value = e.currentTarget.value.toUpperCase();
            }}
          />
        </label>
        <label>
          Mức giảm (%) <em>*</em>
          <input
            name="percent"
            type="number"
            min="0.01"
            max="100"
            step="0.01"
            required
            placeholder="10"
            defaultValue={item?.percent}
          />
        </label>
        <label>
          Đơn tối thiểu (VNĐ)
          <input
            name="minSubtotal"
            type="number"
            min="0"
            max={maxAmount}
            defaultValue={item?.minSubtotal ?? 0}
          />
        </label>
        <label>
          Giảm tối đa (VNĐ) <em>*</em>
          <input
            name="maxDiscountAmount"
            type="number"
            required
            min="1"
            max={maxAmount}
            placeholder="100000"
            defaultValue={item?.maxDiscountAmount}
          />
        </label>
        <label>
          Bắt đầu <em>*</em>
          <input
            name="startsAt"
            type="datetime-local"
            min="1000-01-01T07:00"
            max="9999-12-31T23:59"
            step="any"
            required
            defaultValue={item && localValue(item.startsAt)}
          />
        </label>
        <label>
          Kết thúc <em>*</em>
          <input
            name="endsAt"
            type="datetime-local"
            min="1000-01-01T07:00"
            max="9999-12-31T23:59"
            step="any"
            required
            defaultValue={item && localValue(item.endsAt)}
          />
        </label>
      </div>
      <p className="account-form-hint">
        Giờ Việt Nam (UTC+7). Đơn tối thiểu tính trên tiền hàng trước phí vận
        chuyển.
      </p>
      <label className="voucher-enabled">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={item?.isActive ?? true}
        />
        Hiện mã trong thời gian áp dụng
      </label>
    </>
  );
}
function Summary({ item }: Readonly<{ item: Voucher }>) {
  return (
    <div className="account-target">
      <strong>
        {item.code} · {voucherStatuses[item.status]}
      </strong>
      <span>
        Giảm {item.percent}% tối đa {formatCurrency(item.maxDiscountAmount)}
      </span>
      <span>Đơn từ {formatCurrency(item.minSubtotal)}</span>
      <span>
        {[item.startsAt, item.endsAt]
          .map((value) =>
            new Date(value).toLocaleString("vi-VN", {
              timeZone: "Asia/Ho_Chi_Minh",
            }),
          )
          .join(" – ")}{" "}
        (UTC+7)
      </span>
    </div>
  );
}
interface Props {
  action: VoucherAction;
  close: () => void;
  done: (message: string) => void;
}
export function VoucherDialog({ action, close, done }: Readonly<Props>) {
  const { mode, item: original } = action;
  const id = original?.id;
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const load = mode === "view" || mode === "edit";
  const detail = useQuery({
    queryKey: ["admin", "voucher", id],
    queryFn: ({ signal }) => getVoucher(String(id), signal),
    enabled: load,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
    retry: false,
  });
  const item = load ? detail.data : original;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const editing = mode === "edit" || mode === "create";
  const toggle = item?.isActive ? "Ẩn mã" : "Hiện mã";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || mode === "view") return;
    const input = editing
      ? fields(new FormData(event.currentTarget))
      : undefined;
    if (input) {
      if (!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(input.code))
        return setError(
          "Mã phải bắt đầu bằng chữ cái A–Z hoặc số và chỉ được thêm dấu gạch ngang hoặc gạch dưới.",
        );
      if (input.startsAt >= input.endsAt)
        return setError("Thời điểm kết thúc phải sau thời điểm bắt đầu.");
    }
    setBusy(true);
    setError("");
    try {
      if (mode === "create" && input) {
        const body = JSON.stringify(input);
        if (attempt.current?.body !== body) {
          attempt.current = { body, key: crypto.randomUUID() };
        }
        await createVoucher(input, attempt.current.key);
        done("Đã tạo mã " + input.code);
      } else if (item && mode === "edit" && input) {
        const changes = Object.fromEntries(
          Object.entries(input).filter(
            ([key, value]) => item[key as keyof VoucherInput] !== value,
          ),
        );
        if (!Object.keys(changes).length) return close();
        await updateVoucher(item, changes);
        done("Đã cập nhật mã " + input.code);
      } else if (item && mode === "delete") {
        await deleteVoucher(item);
        done("Đã xóa mã " + item.code);
      } else if (item && mode === "toggle") {
        await updateVoucher(item, { isActive: !item.isActive });
        done((item.isActive ? "Đã ẩn mã " : "Đã hiện mã ") + item.code);
      }
    } catch (err) {
      setError(voucherError(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <AccountDialog
      title={mode === "toggle" ? toggle : titles[mode]}
      onClose={close}
      busy={busy}
    >
      {load && detail.isPending ? (
        <p role="status">Đang tải mã ưu đãi…</p>
      ) : load && detail.isError ? (
        <div className="orders-state" role="alert">
          {voucherError(detail.error)}
          <button className="orders-button" onClick={() => detail.refetch()}>
            Thử lại
          </button>
        </div>
      ) : (
        <form className="account-editor" onSubmit={submit}>
          <fieldset disabled={busy}>
            {editing ? <Editor item={item} /> : item && <Summary item={item} />}
            {mode === "delete" && (
              <p>
                Chỉ có thể xóa mã chưa được dùng trong đơn hàng. Thao tác này
                không thể hoàn tác.
              </p>
            )}
            {mode === "toggle" && (
              <p>
                {item?.isActive
                  ? "Khách hàng sẽ không thể dùng mã này cho đơn mới."
                  : "Khách hàng chỉ có thể dùng mã trong khoảng thời gian đã thiết lập."}
              </p>
            )}
          </fieldset>
          {error && (
            <p role="alert" className="account-form-error">
              {error}
            </p>
          )}
          <footer>
            <button type="button" disabled={busy} onClick={close}>
              {mode === "view" ? "Đóng" : "Hủy"}
            </button>
            {mode !== "view" && (
              <button type="submit" disabled={busy} className="is-danger-solid">
                {busy
                  ? "Đang xử lý…"
                  : mode === "toggle"
                    ? toggle
                    : mode === "delete"
                      ? "Xác nhận xóa"
                      : mode === "create"
                        ? "Tạo mã"
                        : "Lưu thay đổi"}
              </button>
            )}
          </footer>
        </form>
      )}
    </AccountDialog>
  );
}
