import { basicMeasurements, fittedMeasurements, pantsMeasurements } from "../config/tailoring.constants";
import type { Fit, RequestData } from "../types/tailoring.types";

export function measurementFields(fit: Fit) {
  return { STRAIGHT: basicMeasurements, FITTED: fittedMeasurements, PANTS: pantsMeasurements }[fit];
}

export function validReferenceImage(file: File) {
  return (file.type === "image/jpeg" || file.type === "image/png") && file.size > 0 && file.size <= 5 * 1024 ** 2;
}

export function buildTailoringRequest(form: FormData, fit: Fit, referenceImageFileIds: string[]): RequestData {
  const read = (key: string) => String(form.get(key) ?? "").trim();
  const fields = measurementFields(fit);
  const size = fit === "STRAIGHT" ? read("size") : "";
  return {
    fullName: read("fullName"),
    phone: read("phone"),
    email: read("email"),
    garmentType: read("garmentType"),
    quantity: Number(read("quantity")),
    fitType: fit,
    fabricSource: read("fabricSource") === "SHOP" ? "SHOP" : "CUSTOMER",
    ...(size && { size }),
    measurements: size ? {} : Object.fromEntries(Object.keys(fields).map(key => [key, Number(read(key))])),
    note: read("note"),
    address: read("address"),
    referenceImageFileIds,
  };
}
