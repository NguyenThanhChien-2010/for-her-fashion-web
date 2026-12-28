export type NoticeType = "ORDER_CREATED" | "TAILORING_REQUESTED";

export interface Notice {
  id: string;
  type: NoticeType;
  title: string;
  message: string;
  refId: string | null;
  actionUrl: string | null;
  createdAt: string;
}

export interface Inbox {
  items: Notice[];
  pagination: { page: number; limit: number; total: number };
}
