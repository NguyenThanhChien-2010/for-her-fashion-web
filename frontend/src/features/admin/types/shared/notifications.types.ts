export type Notice = { id: string; title: string; message: string; refId: string; createdAt: string };
export type Inbox = { data: { items: Notice[]; pagination: { total: number } } };
