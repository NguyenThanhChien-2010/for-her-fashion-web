import type { imageLabels, ticketStatuses } from "../config/tailoring.constants";
export type ImageKind = keyof typeof imageLabels;
export type PaymentMethod = "MOMO" | "VNPAY";

export type Fit = "STRAIGHT" | "FITTED" | "PANTS";
export interface RequestData {
  fullName: string;
  email: string;
  phone: string;
  garmentType: string;
  fitType: Fit;
  fabricSource: "SHOP" | "CUSTOMER";
  quantity: number;
  size?: string;
  measurements: Record<string, number>;
  note: string;
  address: string;
  referenceImageFileIds: string[];
  referenceImageKinds?: ImageKind[];
}

export interface Ticket extends Omit<RequestData, "referenceImageFileIds" | "referenceImageKinds" | "address"> {
  address: string | null;
  id: string;
  code: string;
  createdAt: string;
  status: keyof typeof ticketStatuses;
  consultationContent: string | null;
  quoteAmount: number | null;
  expectedCompletionDate: string | null;
  paidAmount: number;
  simulated: boolean;
  version: number;
  quoteResult: string | null;
  referenceImages: { fileId: string; url: string; kind?: ImageKind }[];
}
