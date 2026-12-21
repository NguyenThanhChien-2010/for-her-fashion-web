import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiEnvelope, ProductImage } from "@/features/home/model/home.types";
import { httpClient } from "@/shared/api/httpClient";
import { postOnce, useCustomerId } from "./customer";

export interface CartLine {
  id: string;
  variantId: string;
  productName: string;
  slug: string;
  images: ProductImage[];
  color: { id: string; name: string };
  size: { code: string };
  quantity: number;
  selected: boolean;
  unitPrice: number;
  originalUnitPrice: number;
  availableQuantity: number;
  eligible: boolean;
  ineligibleReason: string | null;
}

export function mapLine(item: CartLine) {
  const image = item.images.find(entry => entry.colorId === item.color.id) ?? item.images[0];
  return {
    ...item, name: item.productName, imageUrl: image?.url ?? "",
    colorName: item.color.name, size: item.size.code, originalPrice: item.originalUnitPrice,
  };
}

interface Cart { version: number; items: CartLine[] }
type Change =
  | { quantity: number; id: string }
  | { selectedItemIds: string[] }
  | { itemIds: string[] };

const path = "/me/cart";
export const cartKey = (id: string | null) => ["cart", id] as const;

export function useCart() {
  const id = useCustomerId();
  return useQuery({
    queryKey: cartKey(id), enabled: !!id, retry: false, refetchOnWindowFocus: "always",
    queryFn: async () => (await httpClient.get<ApiEnvelope<Cart>>(path)).data.data,
  });
}

export function useAddItem() {
  const id = useCustomerId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (item: {variantId: string; quantity: number}) => postOnce<Cart>(path + "/items", item),
    onSuccess: () => client.invalidateQueries({queryKey: cartKey(id)}),
  });
}

export function useCartEditor() {
  const id = useCustomerId();
  const client = useQueryClient();
  const cart = useCart();
  const version = cart.data?.version;
  const items = cart.data?.items.map(mapLine) ?? [];
  const selected = items.filter(item => item.selected).map(item => item.id);
  const change = useMutation({
    mutationFn: async (input: Change) => {
      if ("itemIds" in input) {
        return postOnce<Cart>(path + "/items/bulk-delete", { ...input, version, confirmed: true });
      }
      if ("quantity" in input) {
        const response = await httpClient.patch<ApiEnvelope<Cart>>(path + "/items/" + input.id, {
          quantity: input.quantity, version,
        });
        return response.data.data;
      }
      return (await httpClient.put<ApiEnvelope<Cart>>(path + "/selection", { ...input, version })).data.data;
    },
    onSuccess: data => client.setQueryData(cartKey(id), data),
    onError: () => client.invalidateQueries({queryKey: cartKey(id)}),
  });
  function remove(itemIds: string[]) {
    if (window.confirm("Xóa sản phẩm đã chọn khỏi giỏ hàng?")) change.mutate({itemIds});
  }
  return {
    items, loading: cart.isLoading, busy: change.isPending,
    error: cart.error ?? change.error, retry: cart.refetch,
    setQuantity: (id: string, quantity: number) => change.mutate({ id, quantity }),
    toggleSelected: (id: string) => change.mutate({
      selectedItemIds: selected.includes(id) ? selected.filter(key => key !== id) : [...selected, id],
    }),
    setAllSelected: (all: boolean) => change.mutate({selectedItemIds: all ? items.map(item => item.id) : []}),
    removeItem: (id: string) => remove([id]),
    removeSelected: () => remove(selected),
  };
}
