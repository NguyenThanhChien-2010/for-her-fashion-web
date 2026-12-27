import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { shopError } from "@/features/shopping/cart/api/customer.api";
import { changeAddress, fetchMyAddresses } from "../api/customer-account.api";
import type { UserAddress } from "../types/customer-account.types";

const primary = "min-h-11 rounded-bl-2xl rounded-tr-2xl border border-neutral-900 bg-neutral-900 px-5 font-semibold text-white hover:bg-white hover:text-neutral-900 disabled:opacity-50";
const inputStyle = "mt-2 block min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 font-normal focus:border-black focus-visible:outline-none";

export function AddressBook({ userId }: Readonly<{ userId: string }>) {
  const client = useQueryClient();
  const queryKey = ["customer-account", userId, "addresses"];
  const query = useQuery({ queryKey, queryFn: fetchMyAddresses });
  const [editing, setEditing] = useState<UserAddress | "new" | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const current = editing === "new" ? null : editing;
  const mustBeDefault = !query.data?.length || current?.isDefault;
  const mutation = useMutation({
    mutationFn: changeAddress,
    onSuccess: async addresses => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, addresses);
      setEditing(null);
      setDeleting(null);
    },
  });

  if (query.isLoading) return <p className="w-full" role="status">Đang tải địa chỉ…</p>;
  if (query.isError) return <p role="alert" className="w-full">{shopError(query.error)} <button className="underline" onClick={() => void query.refetch()}>Thử lại</button></p>;
  return (
    <>
      {!editing && (
        <button type="button" disabled={mutation.isPending} className={primary + " ml-auto text-sm"} onClick={() => { mutation.reset(); setDeleting(null); setEditing("new"); }}>+ Thêm địa chỉ</button>
      )}
      <div className="w-full min-w-0 space-y-4 text-sm">
        {mutation.isError && <p role="alert" className="text-red-700">{shopError(mutation.error)}</p>}
        {editing ? (
          <AddressForm current={current} mustBeDefault={Boolean(mustBeDefault)} pending={mutation.isPending}
            onCancel={() => { setEditing(null); mutation.reset(); }}
            onSave={input => mutation.mutate({ action: "save", id: current?.id, input })} />
        ) : (
          <fieldset disabled={mutation.isPending} className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {!query.data?.length && <p className="col-span-full py-6 text-center text-neutral-500">Bạn chưa có địa chỉ giao hàng.</p>}
            {query.data?.map(address => (
              <article key={address.id} className="flex min-w-0 flex-col rounded-bl-2xl rounded-tr-2xl border border-neutral-200 px-[16.5px] py-5 [overflow-wrap:anywhere]">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="font-bold">{address.recipientName}</h3>
                  <span>{address.phone}</span>
                  {address.isDefault && <span className="rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">Mặc định</span>}
                </div>
                <p className="mt-2 text-neutral-600">{address.addressLine}</p>
                <div className="mt-auto flex flex-wrap items-center justify-end gap-3 pt-3 font-semibold">
                  {deleting === address.id ? <>
                    <button onClick={() => setDeleting(null)}>Hủy</button>
                    <button className="text-red-700" onClick={() => mutation.mutate({ action: "delete", id: address.id })}>Xác nhận xóa</button>
                  </> : <>
                    <div className="flex gap-1">
                      <button type="button" aria-label="Sửa địa chỉ" title="Sửa địa chỉ" className="grid size-8 place-items-center rounded-full hover:bg-neutral-100" onClick={() => { mutation.reset(); setDeleting(null); setEditing(address); }}>
                        <svg aria-hidden="true" className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m15 5 4 4M3 21l5-1L21 7a2.83 2.83 0 0 0-4-4L4 16Z" />
                        </svg>
                      </button>
                      <button type="button" aria-label="Xóa địa chỉ" title="Xóa địa chỉ" className="grid size-8 place-items-center rounded-full text-[#b31f29] hover:bg-red-50" onClick={() => setDeleting(address.id)}>
                        <svg aria-hidden="true" className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7" />
                        </svg>
                      </button>
                    </div>
                  </>}
                </div>
              </article>
            ))}
          </fieldset>
        )}
      </div>
    </>
  );
}

export function AddressForm({ current, mustBeDefault, pending, onCancel, onSave }: Readonly<{
  current?: UserAddress | null;
  mustBeDefault: boolean;
  pending: boolean;
  onCancel: () => void;
  onSave: (input: Omit<UserAddress, "id">) => void;
}>) {
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    onSave({
      recipientName: String(values.get("recipientName")).trim(),
      phone: String(values.get("phone")).trim(),
      addressLine: String(values.get("addressLine")).trim(),
      isDefault: Boolean(mustBeDefault || values.has("isDefault")),
    });
  }

  return (
    <form onSubmit={save}>
      <fieldset disabled={pending} className="grid min-w-0 gap-4 font-semibold sm:grid-cols-2">
        <legend className="mb-4 text-base">{current ? "Sửa địa chỉ" : "Thêm địa chỉ"}</legend>
        <label>Họ tên người nhận <span className="text-red-600">*</span>
          <input className={inputStyle} name="recipientName" autoComplete="name" defaultValue={current?.recipientName} required maxLength={150} pattern=".*\S.*" />
        </label>
        <label>Số điện thoại <span className="text-red-600">*</span>
          <input className={inputStyle} name="phone" type="tel" autoComplete="tel" defaultValue={current?.phone} required pattern="(?:0|\+84)[0-9]{9,10}" title="Nhập số điện thoại bắt đầu bằng 0 hoặc +84, tiếp theo là 9 đến 10 chữ số." />
        </label>
        <label className="sm:col-span-2">Địa chỉ nhận hàng <span className="text-red-600">*</span>
          <input className={inputStyle} name="addressLine" autoComplete="street-address" defaultValue={current?.addressLine} required maxLength={255} pattern=".*\S.*" placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố" />
        </label>
        <label className="flex items-center gap-2 font-normal sm:col-span-2">
          <input type="checkbox" name="isDefault" className="size-4 accent-neutral-900" defaultChecked={mustBeDefault} disabled={mustBeDefault} />
          <span>Đặt làm địa chỉ mặc định</span>
        </label>
        <div className="flex items-center justify-end gap-5 sm:col-span-2">
          <button type="button" onClick={onCancel}>Hủy</button>
          <button className={primary} type="submit">{pending ? "Đang lưu…" : "Lưu địa chỉ"}</button>
        </div>
      </fieldset>
    </form>
  );
}
