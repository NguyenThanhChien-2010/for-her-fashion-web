import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ticketStatuses } from "@/features/tailoring/config/tailoring.constants";
import { tailoringErrorMessage } from "@/features/tailoring/api/tailoring.api";
import { tailoringHistoryKey } from "@/features/tailoring/hooks/useTailoringHistory";
import { linkOrder, updateRequest } from "../../api/sales/tailoring.api";
import type { AdminTicket, Status } from "../../types/sales/tailoring.types";
import { AdminToast } from "../shared/AdminToast";
import { AdminSelect } from "../shared/AdminSelect";

function formatQuoteAmount(input: HTMLInputElement) {
  const raw = input.value;
  const digits = raw.replaceAll(".", "");
  if (!/^\d{0,12}$/.test(digits)) {
    input.setCustomValidity("Vui lòng nhập tối đa 12 chữ số.");
    return;
  }
  input.setCustomValidity("");
  const right = raw.slice(input.selectionStart ?? raw.length).replaceAll(".", "").length;
  const formatted = digits ? Number(digits).toLocaleString("vi-VN") : "";
  input.value = formatted;
  let cursor = formatted.length;
  for (let remaining = right; remaining > 0 && cursor > 0;) {
    if (formatted[--cursor] !== ".") remaining--;
  }
  input.setSelectionRange(cursor, cursor);
}

type Stage = Exclude<Status, "COMPLETED">;
const stages: Record<Exclude<Stage, "CANCELLED">, Status[]> = {
  NEW: ["NEW", "QUOTED", "DEPOSITED", "PAID", "COMPLETED", "CANCELLED"],
  CONTACTED: ["CONTACTED", "QUOTED", "DEPOSITED", "PAID", "COMPLETED", "CANCELLED"],
  QUOTED: ["QUOTED", "DEPOSITED", "PAID", "COMPLETED", "CANCELLED"],
  PAID: ["PAID", "COMPLETED"],
  DEPOSITED: ["DEPOSITED", "PAID", "COMPLETED"],
};

function ConsultationStatus({ initial, status, disabled, onEdit }: {
  initial: keyof typeof stages; status: Status; disabled: boolean; onEdit: (value: Status) => void;
}) {
  return <div className="grid gap-2 text-xs">
    <span>Trạng thái</span>
    <input type="hidden" name="status" value={status} />
    <AdminSelect<Status>
      id="tailoring-consultation-status"
      ariaLabel="Trạng thái"
      portal
      disabled={disabled}
      value={status}
      options={stages[initial].map(value => ({
        value, label: value === "CANCELLED" ? "Hủy yêu cầu" : ticketStatuses[value],
      }))}
      onChange={onEdit}
    />
  </div>;
}

function readonly(status: Status): status is "CANCELLED" | "COMPLETED" {
  return status === "CANCELLED" || status === "COMPLETED";
}

export function TailoringConsultation({ ticket, reload }: { ticket: AdminTicket; reload: () => void }) {
  const client = useQueryClient();
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [editing, setEditing] = useState(false);
  const [choice, setChoice] = useState<{ version: number; status: Status }>();
  const selected = choice?.version === ticket.version ? choice.status : ticket.status;
  const completing = selected === "COMPLETED";
  const needsAmount = selected === "QUOTED" || selected === "DEPOSITED" || selected === "PAID";
  const [problem, setProblem] = useState("");
  const attempt = useRef<{ code: string; version: number; key: string } | null>(null);
  const mutation = useMutation({
    mutationFn: (fn: () => Promise<AdminTicket>) => fn(),
    retry: false,
    onSuccess: saved => {
      setEditing(false);
      attempt.current = null;
      setChoice(undefined);
      setDirty(false);
      setProblem("");
      setNotice(saved.status === "COMPLETED" ? "Đã liên kết đơn KiotViet" :
        saved.status === "CANCELLED" ? "Đã hủy yêu cầu" : "Đã lưu tư vấn");
      client.setQueryData(["admin", "tailoring", "detail", saved.id], saved);
      void client.invalidateQueries({ queryKey: ["admin", "tailoring", "list"] });
      void client.invalidateQueries({ queryKey: ["admin", "tailoring", "history", saved.id] });
      void client.invalidateQueries({ queryKey: tailoringHistoryKey(saved.accountId) });
    },
  });
  const busy = mutation.isPending;
  const conflict = isAxiosError(mutation.error) && mutation.error.response?.status === 409;
  function save(form: HTMLFormElement) {
    const fields = new FormData(form);
    const status = fields.get("status") as Stage;
    const consultationContent = String(fields.get("consultation") ?? "").trim();
    const expectedCompletionDate = String(fields.get("expectedCompletionDate") ?? "") || null;
    const dateChanged = expectedCompletionDate !== ticket.expectedCompletionDate;
    const paymentRecorded = ticket.status === "PAID" || ticket.status === "DEPOSITED";
    const contentChanged = consultationContent && consultationContent !== ticket.consultationContent;
    if (!needsAmount && !consultationContent && !dateChanged) return setProblem("Vui lòng nhập nội dung tư vấn.");
    const quoteAmount = Number(String(fields.get("quoteAmount") ?? "").replaceAll(".", ""));
    if ((needsAmount || ticket.quoteAmount || quoteAmount) &&
        (!Number.isSafeInteger(quoteAmount) || quoteAmount < 1 || quoteAmount > 999999999999))
      return setProblem("Vui lòng nhập tổng tiền báo giá bằng số nguyên dương.");
    const confirmingPayment = status !== ticket.status && (status === "PAID" || status === "DEPOSITED");
    if (paymentRecorded && !confirmingPayment && !contentChanged && !dateChanged) {
      setDirty(false);
      setEditing(false);
      return;
    }
    if (confirmingPayment && !window.confirm(status === "PAID"
      ? "Xác nhận đã nhận đủ " + quoteAmount.toLocaleString("vi-VN") + " đ cho yêu cầu này?"
      : "Xác nhận đã nhận tiền cọc? Sau khi xác nhận, tổng tiền sẽ bị khóa.")) return;
    if (status === "CANCELLED" && !window.confirm("Hủy yêu cầu " + ticket.code + "? Sau khi hủy sẽ không thể cập nhật tiếp.")) return;
    setProblem("");
    mutation.mutate(() => updateRequest(ticket.id, {
      version: ticket.version,
      ...(consultationContent && (!paymentRecorded || contentChanged) && { consultationContent }),
      ...((!paymentRecorded || confirmingPayment) && { status }),
      ...(quoteAmount && (!paymentRecorded || confirmingPayment) && { quoteAmount }),
      ...(dateChanged && { expectedCompletionDate }),
    }));
  }
  function link(form: HTMLFormElement) {
    const code = String(new FormData(form).get("order") ?? "").trim();
    if (!code) return setProblem("Vui lòng nhập mã đơn KiotViet.");
    if (!window.confirm(`Liên kết đơn ${code} và hoàn tất yêu cầu ${ticket.code}? Thao tác này không thể hoàn tác.`)) return;
    if (attempt.current?.code !== code || attempt.current.version !== ticket.version)
      attempt.current = { code, version: ticket.version, key: crypto.randomUUID() };
    const key = attempt.current.key;
    setProblem("");
    mutation.mutate(() => linkOrder(ticket.id, ticket.version, code, key));
  }

  return <>
    {notice && <AdminToast title={notice} onClose={() => setNotice("")}/>}
    <section className="orders-panel">
      <h2>
        Tư vấn và báo giá
        {!readonly(ticket.status) && (
          <button type="button" className="orders-button" disabled={busy} onClick={() => {
            setChoice(undefined);
            setDirty(false);
            setProblem("");
            mutation.reset();
            setEditing(!editing);
          }}>
            {editing ? "Hủy" : "Sửa"}
          </button>
        )}
      </h2>
      {ticket.quoteAmount != null && <dl className="tailoring-payment-summary border-b border-[#ececec]">
        <div><dt>Tổng tiền</dt><dd>{ticket.quoteAmount.toLocaleString("vi-VN")} đ</dd></div>
        <div><dt>{ticket.simulated ? "VNPay giả lập" : "Đã thu trực tuyến"}</dt><dd>{ticket.paidAmount.toLocaleString("vi-VN")} đ</dd></div>
      </dl>}
      {readonly(ticket.status) || !editing ? <dl>
        <div><dt>Trạng thái</dt><dd>{ticketStatuses[ticket.status]}</dd></div>
        <div><dt>Nội dung</dt><dd>{ticket.consultationContent || "—"}</dd></div>
        {ticket.expectedCompletionDate && <div><dt>Ngày dự kiến hoàn thành</dt><dd>{ticket.expectedCompletionDate.split("-").reverse().join("/")}</dd></div>}
        {!ticket.quoteAmount && ticket.quoteResult && <div><dt>Báo giá</dt><dd>{ticket.quoteResult}</dd></div>}
        {ticket.kiotOrderCode && <div><dt>Đơn KiotViet</dt><dd>{ticket.kiotOrderCode}
          {ticket.kiotLinkedAt && <small>{new Date(ticket.kiotLinkedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</small>}
        </dd></div>}
      </dl> : <form className="tailoring-quote-form" key={ticket.version} onChange={() => { if (!completing) setDirty(true); }}
        onSubmit={event => { event.preventDefault(); if (completing) link(event.currentTarget); else save(event.currentTarget); }}>
        <fieldset className="tailoring-editor" disabled={busy}>
          <div className="tailoring-quote-row">
            <ConsultationStatus initial={ticket.status} status={selected} disabled={busy} onEdit={status => {
              if (status === "COMPLETED" && dirty) {
                setProblem("Lưu nội dung tư vấn trước khi hoàn thành.");
                return;
              }
              setProblem("");
              setChoice({ version: ticket.version, status });
            }} />
            {!completing && <>
              <label><span>Tổng tiền (VNĐ) {needsAmount && <span aria-hidden="true" className="text-[#d71920]">*</span>}</span>
                <input name="quoteAmount" type="text" inputMode="numeric"
                  onChange={event => formatQuoteAmount(event.currentTarget)}
                  required={needsAmount} readOnly={ticket.status === "PAID" || ticket.status === "DEPOSITED"}
                  className="read-only:cursor-not-allowed read-only:bg-neutral-100!"
                  defaultValue={ticket.quoteAmount?.toLocaleString("vi-VN") ?? ""} placeholder="Nhập số tiền"/>
              </label>
              <label>Ngày dự kiến xong
                <input name="expectedCompletionDate" type="date" defaultValue={ticket.expectedCompletionDate ?? ""}/>
              </label>
            </>}
          </div>
          {completing ? <>
            <label>Mã đơn đã chốt với khách
              <input name="order" required maxLength={100} placeholder="Nhập mã đơn KiotViet"/>
            </label>
            <button type="submit" className="orders-button tailoring-primary">Xác minh và hoàn thành</button>
          </> : <>
          <label><span>Nội dung tư vấn</span>
            <textarea name="consultation" rows={5} maxLength={2000} defaultValue={ticket.consultationContent ?? ""}
              placeholder="Ghi nhận trao đổi với khách hàng…"/>
          </label>
          <button type="submit" className="orders-button tailoring-primary" disabled={!dirty && selected === ticket.status}>Lưu tư vấn</button>
          </>}
        </fieldset>
      </form>}
    </section>
    {busy && <p role="status">Đang xử lý…</p>}
    {(problem || mutation.isError) && <div className="tailoring-error" role="alert">
      {problem || tailoringErrorMessage(mutation.error)}
      {conflict && <button className="orders-button" onClick={() => {
        if (dirty && !window.confirm("Tải lại dữ liệu sẽ bỏ các thay đổi chưa lưu. Tiếp tục?")) return;
        setDirty(false);
        setChoice(undefined);
        mutation.reset();
        reload();
      }}>Tải lại yêu cầu</button>}
    </div>}
  </>;
}
