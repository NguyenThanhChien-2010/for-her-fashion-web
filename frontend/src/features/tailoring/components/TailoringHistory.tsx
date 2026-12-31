import { PaymentButton } from "./TailoringPayment";
import { Link } from "react-router-dom";
import { tailoringErrorMessage, ticketsPerPage } from "../api/tailoring.api";
import { useTailoringHistory } from "../hooks/useTailoringHistory";
import { fitLabels, imageLabels, ticketStatuses } from "../config/tailoring.constants";
import { measurementFields } from "../lib/tailoringForm";
import type { Ticket } from "../types/tailoring.types";
import "../styles/history.css";

const date = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

function Hanger() {
  return <svg aria-hidden="true" viewBox="0 0 32 32" width="34" height="34" fill="none"
    stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1-1.5 2.3V16L3.8 23a1.6 1.6 0 0 0 .8 3h22.8a1.6 1.6 0 0 0 .8-3L16 16"/>
  </svg>;
}

function RequestCard({ ticket }: { ticket: Ticket }) {
  const sample = ticket.referenceImages.find(image => image.kind === "SAMPLE") ?? ticket.referenceImages[0];
  const measurements = Object.entries(measurementFields(ticket.fitType))
    .filter(([key]) => ticket.measurements[key] != null);
  const expectedDate = ticket.status !== "CANCELLED" && ticket.expectedCompletionDate;
  const paidPercent = ticket.quoteAmount ? Math.floor(ticket.paidAmount * 100 / ticket.quoteAmount) : null;
  const reply = ticket.consultationContent || ticket.quoteResult || ticket.quoteAmount || expectedDate;

  return <article className="request-card">
    <header>
      <span>Mã yêu cầu <strong>{ticket.code}</strong></span>
      <span className="request-status" data-status={ticket.status}>{ticketStatuses[ticket.status]}</span>
    </header>
    <div className="request-overview">
      <div className="request-thumb">
        {sample ? <img src={sample.url} alt="" loading="lazy" /> : <Hanger />}
      </div>
      <div>
        <h2>{ticket.garmentType}</h2>
        <time dateTime={ticket.createdAt}>Gửi ngày {date.format(new Date(ticket.createdAt))}</time>
      </div>
      <dl className="request-facts">
        <div><dt>Kiểu may</dt><dd>{fitLabels[ticket.fitType]}{ticket.size && " / Size " + ticket.size}</dd></div>
        <div><dt>Nguồn vải</dt><dd>{ticket.fabricSource === "SHOP" ? "Vải của tiệm" : "Vải của bạn"}</dd></div>
        <div><dt>Số lượng</dt><dd>{ticket.quantity}</dd></div>
      </dl>
    </div>
    {reply && <section className="request-reply">
      {ticket.consultationContent && <div><h3>Tư vấn từ For Her:</h3><p>{ticket.consultationContent}</p></div>}
      {!ticket.quoteAmount && ticket.quoteResult && <div><h3>Báo giá:</h3><p>{ticket.quoteResult}</p></div>}
      {(ticket.quoteAmount || expectedDate) && <div className="request-quote-row">
        {ticket.quoteAmount && <div><h3>Tổng tiền:</h3><p>{ticket.quoteAmount.toLocaleString("vi-VN")} đ</p></div>}
        {expectedDate && <div><h3>Ngày dự kiến hoàn thành:</h3><time dateTime={expectedDate}>{expectedDate.split("-").reverse().join("/")}</time></div>}
      </div>}
      {ticket.paidAmount > 0 && <div>
        <h3>Đã thanh toán{paidPercent !== null && ` ${paidPercent}%`}:</h3>
        <p>{ticket.paidAmount.toLocaleString("vi-VN")} đ</p>
      </div>}
    </section>}
    {(ticket.status === "QUOTED" || (ticket.status === "DEPOSITED" && ticket.paidAmount > 0)) && <PaymentButton key={ticket.version} ticket={ticket} />}
    {(measurements.length > 0 || ticket.address || ticket.note || ticket.referenceImages.length > 0) && (
      <details>
        <summary>
          <span className="request-show">Xem chi tiết</span><span className="request-hide">Thu gọn</span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </summary>
        <div className="request-extra">
          {measurements.length > 0 && <section>
            <h3>Số đo của bạn</h3>
            <dl>{measurements.map(([key, label]) => (
              <div key={key}><dt>{label}</dt><dd>{ticket.measurements[key]} {key === "weightKg" ? "kg" : "cm"}</dd></div>
            ))}</dl>
          </section>}
          {ticket.address && <section><h3>Địa chỉ</h3><p>{ticket.address}</p></section>}
          {ticket.note && <section><h3>Ghi chú của bạn</h3><p>{ticket.note}</p></section>}
          {(["SAMPLE", "FABRIC", null] as const).map(kind => {
            const images = ticket.referenceImages.filter(image => (image.kind ?? null) === kind);
            if (!images.length) return null;
            const title = kind ? imageLabels[kind] : "Ảnh tham khảo";
            return (
              <section key={title} className="min-w-0">
                <h3>{title}</h3>
                <div className="request-photos">
                  {images.map(image => (
                    <a key={image.fileId} href={image.url} target="_blank" rel="noreferrer">
                      <img src={image.url} alt={title} loading="lazy" />
                    </a>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </details>
    )}
  </article>;
}

export function TailoringHistory({ userId, title = "Lịch sử đặt may", titleId }: Readonly<{
  userId: string;
  title?: string;
  titleId?: string;
}>) {
  const { page, setPage, query } = useTailoringHistory(userId);
  return <section className="atelier-history" aria-label={title}>
    <div className="request-toolbar">
      <h2 id={titleId} className="text-xl font-bold sm:text-2xl">{title} {query.data && <span>({query.data.pagination.total})</span>}</h2>
      <Link to="/tailoring"><span aria-hidden="true">＋</span> Đặt may mới</Link>
    </div>
    <HistoryResults page={page} setPage={setPage} query={query} />
  </section>;
}

function HistoryResults({ page, setPage, query }: Readonly<ReturnType<typeof useTailoringHistory>>) {
  if (query.isPending) return <p className="request-message" role="status">Đang tải yêu cầu…</p>;
  if (query.isError) return <p className="request-message" role="alert">{tailoringErrorMessage(query.error)} <button className="underline" onClick={() => void query.refetch()}>Thử lại</button></p>;
  const { items, pagination } = query.data;
  const pages = Math.ceil(pagination.total / ticketsPerPage);
  return <>
    {!items.length && <div className="request-message"><Hanger /><p>Bạn chưa gửi yêu cầu đặt may nào.</p></div>}
    {items.map(ticket => <RequestCard key={ticket.id} ticket={ticket} />)}
    {pages > 1 && <nav aria-label="Phân trang yêu cầu">
      <button disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</button>
      <span>{page} / {pages}</span>
      <button disabled={page >= pages} onClick={() => setPage(page + 1)}>Trang sau</button>
    </nav>}
  </>;
}
