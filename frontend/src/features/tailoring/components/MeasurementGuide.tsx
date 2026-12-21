import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { guideVideos } from "../api/guideVideos";
import { GuideVideo } from "./GuideVideo";

export function MeasurementGuide({ fit }: { readonly fit: "STRAIGHT" | "FITTED" }) {
  const [open, setOpen] = useState(false);
  const source = useQuery(guideVideos).data?.[fit].source;
  if (!source) return null;
  return <details className="atelier-guide" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <g transform="rotate(-45 12 12)">
          <rect x="2" y="8" width="20" height="8" rx="1.5"/>
          <path d="M6 8v4m4-4v3m4-3v4m4-4v3"/>
        </g>
      </svg>
      Xem hướng dẫn cách đo
    </summary>
    {open && <div className="mt-3"><GuideVideo source={source}/></div>}
  </details>;
}
