import { useDressRotation } from "../hooks/useDressRotation";
import { height, width } from "../lib/dressRotation";
import "../styles/dress-preview.css";

const labels = [
  "Mặt trước", "Chếch trước bên trái", "Nghiêng trái", "Chếch sau bên trái",
  "Mặt sau", "Chếch sau bên phải", "Nghiêng phải", "Chếch trước bên phải",
];

export function DressPreview() {
  const { canvas, index, failed, turn, start, move, release } = useDressRotation();

  return (
    <figure
      className="atelier-preview"
      aria-label="Xem áo dài hoa xám viền hồng 360°"
      onKeyDown={event => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        turn(event.key === "ArrowLeft" ? 1 : -1);
      }}
    >
      <div
        className="atelier-photo"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      >
        <canvas ref={canvas} width={width} height={height} role="img"
          aria-label={`Áo dài hoa xám viền hồng · ${labels[index]}`} />
      </div>
      <figcaption>
        <button type="button" aria-label="Xoay sang trái" onClick={() => turn(1)}>
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M13 4 7 10l6 6" fill="none" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </button>
        <div>
          <strong aria-live="polite" aria-atomic="true">{failed ? "Không tải được ảnh" : labels[index]}</strong>
          Kéo ngang để xoay 360°
        </div>
        <button type="button" aria-label="Xoay sang phải" onClick={() => turn(-1)}>
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path d="m7 4 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </button>
      </figcaption>
    </figure>
  );
}
