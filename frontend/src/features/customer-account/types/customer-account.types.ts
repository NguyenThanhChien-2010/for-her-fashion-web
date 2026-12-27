export interface AccountDetail {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  role: "CUSTOMER" | "STAFF" | "ADMIN";
  status: "PENDING_VERIFICATION" | "ACTIVE" | "LOCKED";
  emailVerified?: boolean;
  dateOfBirth: string | null;
  version: number;
}

export interface UserAddress {
  id: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  isDefault: boolean;
}

export interface Membership {
  tier: string;
  milestones?: { tier: string; displayName?: string; threshold: number }[];
  unrankedBirthdayThreshold?: number;
  accumulatedRevenue: number | null;
  regularDiscountPercent: number;
  birthdayDiscountPercent: number;
  syncStatus: "CONFIRMED" | "PENDING" | "NEEDS_VERIFICATION";
  birthdayUseStatus?: "NOT_USED" | "RESERVED" | "USED" | "PENDING_VERIFICATION";
  lastQualifiedTransactionAt?: string | null;
}

export interface MembershipHistoryEntry {
  id: string;
  sourceInvoiceCode?: string;
  sourceChannel?: "ONLINE" | "OFFLINE";
  type: "ACCRUAL" | "RETURN_ADJUSTMENT" | "TIER_CHANGE" | "BIRTHDAY_USAGE";
  amount?: number;
  occurredAt: string;
}

export interface OrderItem {
  unitPrice: number;
  id: string;
  netAmount: number;
  variantId: string;
  sku: string;
  productName: string;
  colorName: string;
  sizeCode: string;
  image: { fileId: string; url: string };
  quantity: number;
}

export interface CustomerOrder {
  subtotal: number;
  discountAmount: number;
  id: string;
  code: string;
  createdAt: string;
  status: string;
  deliveryStatus: string;
  totalAmount: number;
  shippingFee: number;
  paymentMethod: string;
  paymentStatus: string;
  address: { recipientName: string; phone: string; addressLine: string };
  items: OrderItem[];
}

export interface PublicReview {
  id: string;
  productId: string;
  rating: number;
  comment: string;
  images: { fileId: string; url: string; mimeType: string }[];
}

export interface ReviewStats {
  averageRating: number;
  total: number;
  byRating: Record<"1" | "2" | "3" | "4" | "5", number>;
}

export interface ReviewSubmission {
  id: string;
  status: "PENDING" | "APPROVED" | "HIDDEN";
  rating: number;
  comment: string;
  productName: string;
}

export interface OrderHistoryEntry {
  id: string;
  status: string;
  occurredAt: string;
}

export type AddressChange =
  | { action: "save"; id?: string; input: Omit<UserAddress, "id"> }
  | { action: "delete" | "default"; id: string };
