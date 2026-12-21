export type KiotVietScalar = string | number | boolean;
export type KiotVietQuery = Record<
  string,
  KiotVietScalar | KiotVietScalar[] | null | undefined
>;

export interface KiotVietTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

export interface KiotVietPage<T> {
  total: number;
  pageSize: number;
  data: T[];
  removeId?: number[];
}

export interface KiotVietBranch {
  id: number;
  branchName: string;
  address?: string;
  locationName?: string;
  retailerId?: number;
  isActive?: boolean;
}

export interface KiotVietOrderDetail {
  productId: number;
  productCode: string;
  productName: string;
  quantity: number;
  price: number;
  discount?: number;
  note?: string;
  OrderDetailTaxs?: Array<{
    TaxId: number;
  }>;
}

export interface KiotVietOrderRequest {
  isApplyVoucher: false;
  purchaseDate: string;
  branchId: number;
  discount: number;
  description: string;
  method: "Cash" | "Transfer";
  totalPayment: number;
  makeInvoice: false;
  orderDetails: KiotVietOrderDetail[];
  orderDelivery: {
    price: number;
    receiver: string;
    contactNumber: string;
    address: string;
    locationName?: string;
  };
  customer: { code: string; id: number } | {
    code: string;
    name: string;
    contactNumber: string;
    address: string;
    email: string;
    comment: string;
  };
}

export interface KiotVietOrderSnapshot {
  id: number;
  code: string;
  branchId: number;
  purchaseDate: string;
  modifiedDate?: string;
  createdDate?: string;
  status: number;
  statusValue: string;
  description?: string;
  total: number;
  totalPayment: number;
  orderDetails?: KiotVietOrderDetail[];
}

export interface KiotVietProduct {
  id: number;
  code: string;
  name: string;
  fullName?: string;
  description?: string;
  categoryId?: number;
  categoryName?: string;
  allowsSale?: boolean;
  hasVariants?: boolean;
  masterProductId?: number | null;
  basePrice?: number;
  modifiedDate?: string;
  attributes?: Array<{
    productId?: number;
    attributeName: string;
    attributeValue: string;
  }>;
  images?: Array<{ Image?: string; image?: string }> | string[];
  inventories?: Array<{
    branchId: number;
    branchName?: string;
    onHand?: number | null;
    reserved?: number | null;
  }>;
  saleTax?: {
    taxId: number;
    value?: number;
    name?: string;
  };
}

export interface KiotVietCategory {
  categoryId: number;
  categoryName: string;
  parentId?: number;
}

export interface KiotVietProductUpsertRequest {
  name: string;
  code: string;
  fullName: string;
  categoryId: number;
  allowsSale: boolean;
  description?: string;
  hasVariants: false;
  unit: string;
  basePrice: number;
  attributes: Array<{
    attributeName: string;
    attributeValue: string;
  }>;
}

export interface KiotVietCustomer {
  id: number;
  code: string;
  name: string;
  contactNumber?: string;
  email?: string;
}
