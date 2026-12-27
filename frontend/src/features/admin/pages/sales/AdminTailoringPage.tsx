import { useEffect, useRef, useState } from "react";
import { imageLabels } from "@/features/tailoring/config/tailoring.constants";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import { ticketStatuses } from "@/features/tailoring/config/tailoring.constants";
import { measurementFields } from "@/features/tailoring/lib/tailoringForm";
import { tailoringErrorMessage } from "@/features/tailoring/api/tailoring.api";
import { getHistory, getRequest, listRequests } from "../../api/sales/tailoring.api";
import type { Status, AdminTicket } from "../../types/sales/tailoring.types";
import { AdminSelect } from "../../components/shared/AdminSelect";
import { TailoringConsultation } from "../../components/sales/TailoringConsultation";
import { TailoringPriceEditor } from "../../components/sales/TailoringPriceEditor";
import { TailoringVideoEditor } from "../../components/sales/TailoringVideoEditor";

const route = "/admin/tailoring-requests";
const fitLabels = { STRAIGHT: "Form suông", FITTED: "Form ôm", PANTS: "May quần" };
const dates = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});
const date = (value: string) => dates.format(new Date(value));
const filters = [{ value: "", label: "Tất cả trạng thái" },
  ...Object.entries(ticketStatuses)
    .filter(([value]) => value !== "CONTACTED")
    .map(([value, label]) => ({ value, label }))];

function StatusBadge({ status }: { status: Status }) {
  return <span className="orders-badge" data-status={status}>{ticketStatuses[status]}</span>;
}

function Pager({ pagination, go }: {
  pagination: { page: number; limit: number; total: number }; go: (page: number) => void;
}) {
  const { page, limit, total } = pagination;
  const last = Math.max(1, Math.ceil(total / limit));
  if (last === 1 && page === 1) return null;
  return <footer className="accounts-footer">
    <span>Trang {page} / {last}</span>
    <div className="flex gap-2">
      <button className="orders-button" disabled={page <= 1} onClick={() => go(Math.min(page - 1, last))}>Trước</button>
      <button className="orders-button" disabled={page >= last} onClick={() => go(page + 1)}>Sau</button>
    </div>
  </footer>;
}

function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return <div role="alert" className="orders-state">
    <strong>{tailoringErrorMessage(error)}</strong>
    <button className="orders-button" onClick={retry}>Thử lại</button>
  </div>;
}

export function AdminTailoringPage() {
  const [params, setParams] = useSearchParams();
  const videos = params.get("tab") === "videos";
  const listParams = new URLSearchParams(params);
  listParams.delete("tab");
  const searchInput = useRef<HTMLInputElement>(null);
  const search = params.get("search") ?? "";
  const status = filters.find(f => f.value === params.get("status"))?.value ?? "";
  const number = Number(params.get("page"));
  const page = Number.isSafeInteger(number) && number > 0 ? number : 1;
  const query = useQuery({
    queryKey: ["admin", "tailoring", "list", page, search, status],
    enabled: !videos,
    refetchInterval: 15000,
    queryFn: () => listRequests(page, search, status),
    retry: false,
  });
  const data = query.data;
  function filter(text: string, state: string, nextPage = 1) {
    setParams({ ...(text && { search: text }), ...(state && { status: state }),
      ...(nextPage > 1 && { page: String(nextPage) }) });
  }
  return <section className="admin-page orders-page tailoring-admin">
    <div className="admin-breadcrumb">For Her / Bán hàng / Đặt may</div>
    <header className="accounts-heading">
      <h1>Yêu cầu đặt may</h1>
      <TailoringPriceEditor />
    </header>
    <nav className="mb-5 flex gap-6 border-b border-neutral-200 text-sm font-semibold" aria-label="Quản lý đặt may">
      <Link className="border-b-2 border-transparent pb-3 aria-[current=page]:border-[#b31f29] aria-[current=page]:text-[#b31f29]"
        aria-current={!videos ? "page" : undefined} to={{ search: listParams.toString() }}>Yêu cầu đặt may</Link>
      <Link className="border-b-2 border-transparent pb-3 aria-[current=page]:border-[#b31f29] aria-[current=page]:text-[#b31f29]"
        aria-current={videos ? "page" : undefined} to={{ search: new URLSearchParams([...listParams, ["tab", "videos"]]).toString() }}>Video hướng dẫn</Link>
    </nav>
    {videos ? <TailoringVideoEditor/> : <>
    <form className="orders-filters tailoring-filters" key={params.toString()} onSubmit={event => {
      event.preventDefault();
      filter(String(new FormData(event.currentTarget).get("search") ?? "").trim(), status);
    }}>
      <label className="accounts-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
        </svg>
        <input ref={searchInput} type="search" name="search" maxLength={150} defaultValue={search} aria-label="Tìm yêu cầu đặt may"
          placeholder="Mã yêu cầu, tên, SĐT hoặc mã đơn KiotViet"/>
      </label>
      <AdminSelect id="tailoring-filter" ariaLabel="Trạng thái yêu cầu" value={status} options={filters}
        onChange={value => filter(searchInput.current?.value.trim() ?? search, value)} />
      <button type="submit" className="orders-button tailoring-primary">Tìm kiếm</button>
      <button type="reset" className="orders-button" onClick={() => setParams({})}>Đặt lại</button>
    </form>
    <section className="orders-panel" aria-busy={query.isFetching}>
      <h2>Danh sách yêu cầu {data && <span className="orders-count">{data.pagination.total} yêu cầu</span>}</h2>
      {query.isError ? <LoadError error={query.error} retry={() => query.refetch()} /> :
        !data ? <p className="orders-state">Đang tải yêu cầu…</p> : <>
          {!data.items.length ? <div className="orders-state">
            <svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M17 6a7 7 0 0 0 14 0l13 8-5 10-6-3v21H15V21l-6 3-5-10Z"/><path d="M24 14v28" strokeDasharray="3 4"/>
            </svg>
            <strong>{search || status ? "Không có yêu cầu phù hợp." : "Chưa có yêu cầu đặt may."}</strong>
            {search || status ? <button className="orders-button" onClick={() => setParams({})}>Xóa bộ lọc</button>
              : <span>Yêu cầu mới từ khách hàng sẽ hiển thị tại đây.</span>}
          </div> : <div className="orders-scroll">
            <table>
              <thead><tr>{["Mã yêu cầu", "Khách hàng", "Trang phục", "Ngày gửi", "Trạng thái", "Đơn KiotViet", "Thao tác"]
                .map(title => <th key={title}>{title}</th>)}</tr></thead>
              <tbody>{data.items.map(row => {
                const to = { pathname: route + "/" + row.id, search: params.toString() };
                return <tr key={row.id}>
                  <td><Link className="tailoring-code" to={to}>{row.code}</Link></td>
                  <td>{row.fullName}</td>
                  <td>{row.garmentType}</td>
                  <td>{date(row.createdAt)}</td>
                  <td><StatusBadge status={row.status}/></td>
                  <td>{row.kiotOrderCode || "—"}</td>
                  <td><Link to={to} className="orders-button" aria-label={"Xem yêu cầu " + row.code}>Chi tiết</Link></td>
                </tr>;
              })}</tbody>
            </table>
          </div>}
          <Pager pagination={data.pagination} go={next => filter(search, status, next)} />
        </>}
    </section>
    </>}
  </section>;
}

const historyDay = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh",
});
const historyTime = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Ho_Chi_Minh",
});

function RequestHistory({ id, version }: { id: string; version: number }) {
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["admin", "tailoring", "history", id, version, page],
    queryFn: () => getHistory(id, page), retry: false,
  });
  return <section className="orders-panel">
    <h2 className="tailoring-history-title">Lịch sử xử lý</h2>
    {query.isError ? <LoadError error={query.error} retry={() => query.refetch()} /> :
      !query.data ? <p className="orders-state">Đang tải lịch sử…</p> : <>
        <ol className="tailoring-history">
          {query.data.items.map((entry, index) => {
            const paymentEdit = entry.fromStatus === entry.status && (entry.status === "PAID" || entry.status === "DEPOSITED") &&
              (entry.action === "QUOTE_RECORDED" || entry.action === "CONSULTATION_UPDATED");
            return <li key={entry.id} aria-current={page === 1 && index === 0 ? "step" : undefined}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <time dateTime={entry.occurredAt}>
                  {historyDay.format(new Date(entry.occurredAt))} | {historyTime.format(new Date(entry.occurredAt))}
                </time>
                {!paymentEdit && <StatusBadge status={entry.status}/>}
              </div>
              <p>{entry.description.replaceAll(" · ", ": ")}</p>
              {entry.consultationContent && <p>Tư vấn: {entry.consultationContent}</p>}
              {!paymentEdit && entry.quoteResult && <p>Báo giá: {entry.quoteResult}</p>}
            </li>;
          })}
        </ol>
        {!query.data.items.length && <p className="orders-state">Chưa có lịch sử xử lý.</p>}
        <Pager pagination={query.data.pagination} go={setPage}/>
      </>}
  </section>;
}

function PhoneContact({ phone }: { phone: string }) {
  const [feedback, setFeedback] = useState<"copied" | "failed" | null>(null);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 2000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  async function copyPhone() {
    try {
      await navigator.clipboard.writeText(phone);
      setFeedback("copied");
    } catch {
      setFeedback("failed");
    }
  }

  const copied = feedback === "copied";
  return <>
    <span className="inline-flex items-center gap-1">
      <a href={"tel:" + phone}>{phone}</a>
      <button type="button" onClick={copyPhone} aria-label="Sao chép số điện thoại"
        title={copied ? "Đã sao chép" : "Sao chép số điện thoại"}
        className="grid size-7 cursor-pointer place-items-center rounded text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {copied ? <path className="text-green-700" d="m4 12 5 5L20 6" /> : <>
            <rect x="3" y="8" width="13" height="13" rx="3" />
            <path d="M8 8V6a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-2" />
          </>}
        </svg>
      </button>
    </span>
    <span role="status" className={feedback === "failed" ? "block text-xs text-red-700" : "sr-only"}>
      {copied ? "Đã sao chép số điện thoại" : feedback === "failed" && "Không thể sao chép. Vui lòng sao chép thủ công."}
    </span>
  </>;
}

function ReferenceGallery({ images }: { images: AdminTicket["referenceImages"] }) {
  if (!images.length) return null;
  return (
    <div className="tailoring-gallery">
      {(["SAMPLE", "FABRIC", null] as const).map(kind => {
        const group = images.filter(image => (image.kind ?? null) === kind);
        if (!group.length) return null;
        const title = kind ? imageLabels[kind] : "Ảnh tham khảo";
        return (
          <section key={title}>
            <h3>{title} <span>{group.length}</span></h3>
            <div>
              {group.map((image, index) => {
                const url = resolveAssetUrl(image.url);
                return (
                  <a key={image.fileId} href={url} target="_blank" rel="noopener noreferrer"
                    aria-label={`Xem ${title.toLowerCase()} ${index + 1} trong tab mới`}>
                    <img src={url} alt={`${title} ${index + 1}`} />
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function TicketDetails({ ticket }: { ticket: AdminTicket }) {
  return <div>
    <section className="orders-panel">
      <h2>Thông tin khách hàng <StatusBadge status={ticket.status}/></h2>
      <dl className="tailoring-info-grid">
        <div><dt>Họ và tên</dt><dd>{ticket.fullName}</dd></div>
        <div><dt>Điện thoại</dt><dd><PhoneContact key={ticket.phone} phone={ticket.phone} /></dd></div>
        <div><dt>Email</dt><dd>{ticket.email ? <a href={"mailto:" + ticket.email}>{ticket.email}</a> : "—"}</dd></div>
        <div><dt>Ngày gửi</dt><dd>{date(ticket.createdAt)}</dd></div>
        {ticket.address && <div className="col-span-full"><dt>Địa chỉ</dt><dd>{ticket.address}</dd></div>}
      </dl>
    </section>
    <section className="orders-panel">
      <h2>Chi tiết đặt may</h2>
      <dl className="tailoring-info-grid">
        <div><dt>Trang phục</dt><dd>{ticket.garmentType}</dd></div>
        <div><dt>Số lượng</dt><dd>{ticket.quantity}</dd></div>
        <div><dt>Kiểu dáng</dt><dd>{fitLabels[ticket.fitType]}{ticket.size && " / Size " + ticket.size}</dd></div>
        <div><dt>Nguồn vải</dt><dd>{ticket.fabricSource === "SHOP" ? "Vải của cửa hàng" : "Khách tự chuẩn bị"}</dd></div>
        {ticket.note && <div className="col-span-full"><dt>Ghi chú</dt><dd>{ticket.note}</dd></div>}
      </dl>
      <ReferenceGallery images={ticket.referenceImages} />
    </section>
    {Object.values(ticket.measurements).some(value => value != null) && <section className="orders-panel">
      <h2>Số đo</h2>
      <dl className="tailoring-measurements">
        {Object.entries(measurementFields(ticket.fitType)).map(([key, label]) => {
          const value = ticket.measurements[key];
          return value == null ? null : <div key={key}><dt>{label}</dt><dd>{value} {key === "weightKg" ? "kg" : "cm"}</dd></div>;
        })}
      </dl>
    </section>}
  </div>;
}

export function AdminTailoringDetailPage() {
  const { requestId = "" } = useParams();
  const location = useLocation();
  const query = useQuery({
    queryKey: ["admin", "tailoring", "detail", requestId],
    refetchInterval: query => query.state.data?.status === "QUOTED" || query.state.data?.status === "DEPOSITED" ? 15000 : false,
    queryFn: () => getRequest(requestId), retry: false, refetchOnWindowFocus: false,
  });
  const ticket = query.data;
  return <section className="admin-page orders-page tailoring-admin">
    <div className="admin-breadcrumb">For Her / Bán hàng / Đặt may / Chi tiết</div>
    <header className="accounts-heading">
      <h1>{ticket?.code || "Chi tiết đặt may"}</h1>
      <Link className="orders-button" to={route + location.search}>← Danh sách yêu cầu</Link>
    </header>
    {query.isError ? <LoadError error={query.error} retry={() => query.refetch()} /> :
      !ticket ? <p className="orders-state">Đang tải yêu cầu…</p> :
        <div className="orders-layout">
          <TicketDetails ticket={ticket} />
          <div>
            <TailoringConsultation key={ticket.id + "-" + ticket.paidAmount} ticket={ticket} reload={() => query.refetch()}/>
            <RequestHistory key={ticket.id + "-" + ticket.version} id={ticket.id} version={ticket.version}/>
          </div>
        </div>}
  </section>;
}
