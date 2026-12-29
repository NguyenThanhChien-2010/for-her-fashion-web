import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCustomerId } from "./useCustomerId";
import { mapLine } from "../lib/mapLine";
import type { Change } from "../types/cart.types";
import { fetchCart, addItem, changeCart } from "../api/cart.api";

export const cartKey = (id: string | null) => ["cart", id] as const;

export function useCart() {
  const id = useCustomerId();
  return useQuery({
    queryKey: cartKey(id), enabled: !!id, retry: false, refetchOnWindowFocus: "always",
    queryFn: fetchCart,
  });
}

export function useCartCount() {
  return useCart().data?.items.reduce((total, item) => total + item.quantity, 0) ?? 0;
}

export function useAddItem() {
  const id = useCustomerId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: addItem,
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
    mutationFn: (input: Change) => changeCart(input, version),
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
