import { useState } from "react";

interface ProductImageProps {
  src: string;
  alt: string;
  detail?: boolean;
}

export function ProductImage({ src, alt, detail = false }: ProductImageProps) {
  const [visible, setVisible] = useState(src);
  const [failed, setFailed] = useState<string | null>(null);
  const changing = visible !== src;

  async function reveal(image: HTMLImageElement) {
    // Wait for actual pixels before covering the last loaded image.
    await image.decode().catch(() => undefined);
    if (!image.isConnected || !image.naturalWidth) return;
    image.style.opacity = "1";
    if (image.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await image.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 420, easing: "ease-in-out",
      }).finished.catch(() => undefined);
    }
    if (image.isConnected) {
      setVisible(src);
      setFailed(null);
    }
  }

  return (
    <span className={detail
      ? "relative block aspect-[2/3] w-full bg-white"
      : "relative block size-full transition-transform duration-500 group-hover:scale-[1.02] motion-reduce:transform-none motion-reduce:transition-none"}>
      {failed === visible && (
        <span className="flex size-full items-center justify-center px-4 text-center text-sm font-semibold text-neutral-500">
          Chưa có ảnh
        </span>
      )}
      {(changing ? [visible, src] : [visible]).map(url => url !== failed && (
        <img
          key={url}
          src={url}
          alt={url === src ? alt : ""}
          loading={detail || changing ? "eager" : "lazy"}
          fetchPriority={detail ? "high" : "auto"}
          className={`absolute inset-0 size-full ${detail ? "bg-white object-contain lg:object-top" : "bg-[#f3f1ed] object-cover"} ${url === visible ? "" : "opacity-0"}`}
          onLoad={url === visible ? undefined : event => void reveal(event.currentTarget)}
          onError={() => {
            setVisible(url);
            setFailed(url);
          }}
        />
      ))}
    </span>
  );
}
