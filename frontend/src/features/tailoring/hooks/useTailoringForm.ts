import { useRef, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import type { AuthAccount } from "@/features/auth/model/auth.session";
import { submitTicket, tailoringErrorMessage, uploadReferenceImage } from "../api/tailoring.api";
import type { Fit, ImageKind } from "../model/tailoring.types";
import { buildTailoringRequest, measurementFields, validReferenceImage } from "../model/tailoringForm";
import { tailoringHistoryKey } from "./useTailoringHistory";

export const MAX_IMAGES_PER_KIND = 5;

export function useTailoringForm(user: AuthAccount | null, restoreFit: boolean, onSuccess: () => void) {
  const location = useLocation();
  const [fit, setFit] = useState<Fit | null>(() => {
    const previous = restoreFit ? location.state?.fit : null;
    return previous === "FITTED" || previous === "STRAIGHT" || previous === "PANTS" ? previous : null;
  });
  const [files, setFiles] = useState<{ kind: ImageKind; file: File }[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const uploads = useRef(new WeakMap<File, string>());
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const client = useQueryClient();
  const fields = fit ? measurementFields(fit) : null;
  const customer = user?.role === "CUSTOMER";
  const counts = {
    SAMPLE: files.filter(item => item.kind === "SAMPLE").length,
    FABRIC: files.filter(item => item.kind === "FABRIC").length,
  };

  function addImages(kind: ImageKind, selected: File[]) {
    if (counts[kind] + selected.length > MAX_IMAGES_PER_KIND) {
      setError(`Bạn có thể chọn thêm ${MAX_IMAGES_PER_KIND - counts[kind]} ${kind === "SAMPLE" ? "ảnh mẫu" : "ảnh vải"}.`);
      return;
    }
    if (!selected.every(validReferenceImage)) {
      setError("Chọn ảnh JPG hoặc PNG, tối đa 5 MB.");
      return;
    }
    setError("");
    setFiles(current => [...current, ...selected.map(file => ({ kind, file }))]);
  }

  function removeImage(index: number) {
    setFiles(current => current.filter((_, i) => i !== index));
    setError("");
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !customer || busy || !fit) return;
    if (!counts.SAMPLE || !counts.FABRIC) {
      setError("Vui lòng chọn ít nhất 1 ảnh mẫu và 1 ảnh vải.");
      return;
    }
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const referenceImageFileIds: string[] = [];
      const referenceImageKinds: ImageKind[] = [];
      for (const { kind, file } of files) {
        const id = uploads.current.get(file) ?? await uploadReferenceImage(file);
        uploads.current.set(file, id);
        referenceImageFileIds.push(id);
        referenceImageKinds.push(kind);
      }
      const data = buildTailoringRequest(form, fit, referenceImageFileIds);
      data.referenceImageKinds = referenceImageKinds;
      const body = JSON.stringify(data);
      if (attempt.current?.body !== body) attempt.current = { body, key: crypto.randomUUID() };
      await submitTicket(data, attempt.current.key);
      onSuccess();
      void client.invalidateQueries({ queryKey: tailoringHistoryKey(user.id) });
      window.scrollTo(0, 0);
    } catch (err) {
      setError(tailoringErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return { fit, setFit, fields, customer, files, counts, addImages, removeImage, error, busy, send };
}
