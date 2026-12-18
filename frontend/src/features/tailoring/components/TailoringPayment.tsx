import { useId, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { confirmDemoPayment, paymentMethods, startPayment, tailoringErrorMessage, type PaymentMethod } from "../api/tailoring.api";
import { PaymentLogo } from "@/shared/components/PaymentLogo";
import type { Ticket } from "../model/tailoring.types";

const providers = { MOMO: "MoMo", VNPAY: "VNPay" } as const;
const money = (amount: number) => amount.toLocaleString("vi-VN") + " đ";

export function PaymentButton({ ticket }: { ticket: Ticket }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const [demoKey, setDemoKey] = useState("");
  const [plan, setPlan] = useState<"DEPOSIT" | "FULL">(ticket.paidAmount ? "FULL" : "DEPOSIT");
  const methods = useQuery({
    queryKey: ["tailoring-payment-methods"], queryFn: paymentMethods, enabled: open && !!ticket.quoteAmount,
  });
  const payment = useMutation({
    mutationFn: (provider: PaymentMethod) => startPayment(ticket, provider, plan),
    retry: false,
    onSuccess: ({ paymentUrl }) => window.location.assign(paymentUrl),
  });
  const total = ticket.quoteAmount ?? 0;
  const demo = useMutation({
    mutationFn: () => confirmDemoPayment(ticket, plan, demoKey),
    retry: false,
    onSuccess: async () => {
      dialog.current?.close();
      await client.invalidateQueries({ queryKey: ["tailoring"] });
    },
  });
  const busy = payment.isPending || payment.isSuccess || demo.isPending;
  return <div className="request-payment">
    <button type="button" aria-haspopup="dialog" onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
      {ticket.paidAmount ? "Thanh toán phần còn lại" : "Thanh toán"}
    </button>
    <dialog ref={dialog} aria-labelledby={title} onClose={() => { setOpen(false); payment.reset(); setDemoKey(""); demo.reset(); }}
      onCancel={event => { if (busy) event.preventDefault(); }}>
      <header>
        <h3 id={title}>Thanh toán đặt may</h3>
        <button type="button" disabled={busy} aria-label="Đóng" onClick={() => dialog.current?.close()}>×</button>
      </header>
      <dl className="payment-summary">
        <dt>Mã yêu cầu:</dt><dd>{ticket.code}</dd>
        <dt>Trang phục:</dt><dd>{ticket.garmentType}</dd>
        <dt>Số lượng:</dt><dd>{ticket.quantity}</dd>
      </dl>
      {!total ? <>
        <p>For Her cần cập nhật tổng tiền trước khi bạn thanh toán trực tuyến.</p>
        <a href="tel:02866561826">Gọi For Her · 028 6656 1826</a>
      </> : demoKey ? <fieldset disabled={busy}>
        <p className="payment-guide">VNPay · {plan === "DEPOSIT" ? "Đặt cọc 50%" : ticket.paidAmount ? "Còn lại" : "Toàn bộ"} · <strong>
          {money(plan === "DEPOSIT" ? Math.ceil(total / 2) : total - ticket.paidAmount)}
        </strong></p>
        <p>Chỉ dùng để thử nghiệm. Xác nhận sẽ cập nhật trạng thái và thông báo cho quản trị viên. Không thu tiền thật.</p>
        <button type="button" onClick={() => demo.mutate()}>{demo.isPending ? "Đang xác nhận…" : "Xác nhận thanh toán giả lập"}</button>
        <button type="button" onClick={() => { setDemoKey(""); demo.reset(); }}>Quay lại</button>
        {demo.isError && <p role="alert">{tailoringErrorMessage(demo.error)}</p>}
      </fieldset> : <fieldset disabled={busy}>
        {!ticket.paidAmount && <p className="payment-guide">Bạn có thể đặt cọc tối thiểu 50% hoặc thanh toán toàn bộ.</p>}
        {!ticket.paidAmount && <label>
          <input type="radio" name={title} checked={plan === "DEPOSIT"} onChange={() => setPlan("DEPOSIT")}/>
          <span>Đặt cọc 50%</span>
          <strong>{money(Math.ceil(total / 2))}</strong>
        </label>}
        <label>
          <input type="radio" name={title} checked={plan === "FULL"} onChange={() => setPlan("FULL")}/>
          <span>{ticket.paidAmount ? "Còn lại" : "Toàn bộ"}</span>
          <strong>{money(total - ticket.paidAmount)}</strong>
        </label>
        <div className="payment-providers">
        {(Object.keys(providers) as PaymentMethod[]).map(provider => {
          const demoUrl = provider === "VNPAY" && (!ticket.paidAmount || ticket.simulated) && methods.data?.vnpayDemoUrl;
          if (ticket.simulated && !demoUrl) return null;
          const available = demoUrl || methods.data?.[provider];
          return <button type="button" className="payment-provider" key={provider} disabled={!available}
            onClick={() => {
              if (!demoUrl) return payment.mutate(provider);
              window.open(demoUrl, "_blank", "noopener,noreferrer");
              payment.reset();
              setDemoKey(crypto.randomUUID());
            }}>
            {providers[provider]}{demoUrl ? " ↗" : methods.data && !available && " · Chưa khả dụng"}
            <span className="payment-logo" data-provider={provider} aria-hidden="true"><PaymentLogo method={provider} /></span>
          </button>;
        })}
        </div>
        {ticket.simulated && methods.data && !methods.data.vnpayDemoUrl && <p>Chế độ giả lập đã tắt.</p>}
        {busy && <p role="status">Đang chuyển đến cổng thanh toán…</p>}
        {(payment.error || methods.error) && <p role="alert" className="text-red-700">{tailoringErrorMessage(payment.error || methods.error)}</p>}
      </fieldset>}
    </dialog>
  </div>;
}
