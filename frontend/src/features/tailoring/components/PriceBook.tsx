import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { defaultPriceSheet, priceSheetQuery } from "../api/priceSheet.api";
import "../styles/price-book.css";

export function PriceBook() {
  const query = useQuery({ ...priceSheetQuery, refetchInterval: 30_000 });
  if (!query.data) return query.isError
    ? <button type="button" onClick={() => query.refetch()}>Không tải được bảng giá. Thử lại</button>
    : <p role="status">Đang tải bảng giá…</p>;
  const url = query.data.url ?? defaultPriceSheet;
  return <PriceSpread key={url} priceSheet={url} />;
}

function PriceSpread({ priceSheet }: { priceSheet: string }) {
  const [ratio, setRatio] = useState<number>();
  const [failed, setFailed] = useState(false);
  if (failed) return <p role="alert">Không tải được ảnh bảng giá. <button type="button" onClick={() => setFailed(false)}>Thử lại</button></p>;

  return (
    <figure className="price-book">
      <div className="price-book-scroll">
        <a className="price-book-spread" href={priceSheet} target="_blank" rel="noreferrer"
          aria-label="Mở ảnh gốc bảng giá đặt may"
          style={{ aspectRatio: ratio }} data-ready={Boolean(ratio)}>
          <span className="price-book-page price-book-right">
            <img src={priceSheet} alt="" onLoad={({ currentTarget }) =>
              setRatio(currentTarget.naturalWidth / currentTarget.naturalHeight)} onError={() => setFailed(true)} />
          </span>
          <span className="price-book-leaf">
            <span className="price-book-cover" aria-hidden="true">
              <span>FOR HER</span>
              <span>✧</span>
              <span>Bảng giá đặt may</span>
            </span>
            <span className="price-book-page price-book-left">
              <img src={priceSheet} alt="" />
            </span>
          </span>
        </a>
      </div>
      <figcaption>Vuốt ngang để xem cả hai trang.{priceSheet === defaultPriceSheet && " Giá chưa bao gồm tiền vải và công thêu (nếu có)."}</figcaption>
    </figure>
  );
}
