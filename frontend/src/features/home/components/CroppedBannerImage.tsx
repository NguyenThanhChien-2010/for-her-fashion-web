import { useEffect, useRef, useState } from "react";
import { resolveAssetUrl } from "@/shared/lib/resolveAssetUrl";
import type { HomeBanner } from "../model/home.types";

interface CroppedBannerImageProps {
  banner: HomeBanner;
  alt: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
}

interface Size {
  width: number;
  height: number;
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function CroppedBannerImage({
  banner,
  alt,
  loading,
  fetchPriority,
}: CroppedBannerImageProps) {
  const frameRef = useRef<HTMLSpanElement>(null);
  const [frameSize, setFrameSize] = useState<Size>({ width: 0, height: 0 });
  const [imageSize, setImageSize] = useState<Size>({ width: 0, height: 0 });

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
  const cropX = Math.min(1, Math.max(0, finiteOr(banner.cropX, 0.5)));
  const cropY = Math.min(1, Math.max(0, finiteOr(banner.cropY, 0.5)));
  const cropZoom = Math.min(3, Math.max(1, finiteOr(banner.cropZoom, 1)));
  const displayWidth = imageSize.width * baseScale * cropZoom;
  const displayHeight = imageSize.height * baseScale * cropZoom;
  const maxX = Math.max(0, (displayWidth - frameSize.width) / 2);
  const maxY = Math.max(0, (displayHeight - frameSize.height) / 2);
  const offsetX = Math.min(maxX, Math.max(-maxX, (0.5 - cropX) * displayWidth));
  const offsetY = Math.min(
    maxY,
    Math.max(-maxY, (0.5 - cropY) * displayHeight),
  );

  return (
    <span
      ref={frameRef}
      className="relative block h-full w-full overflow-hidden"
    >
      <img
        src={resolveAssetUrl(banner.imageUrl)}
        alt={alt}
        loading={loading}
        fetchPriority={fetchPriority}
        draggable="false"
        className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
        style={{
          width: imageSize.width * baseScale,
          height: imageSize.height * baseScale,
          transform: `translate(calc(-50% + ${offsetX}px), calc(-50% + ${offsetY}px)) scale(${cropZoom})`,
          transformOrigin: "center",
        }}
        onLoad={(event) =>
          setImageSize({
            width: event.currentTarget.naturalWidth,
            height: event.currentTarget.naturalHeight,
          })
        }
      />
    </span>
  );
}
