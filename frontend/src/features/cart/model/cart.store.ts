import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export interface CartItem {
  id: string;
  productId: string;
  variantId?: string;
  sku?: string;
  slug: string;
  name: string;
  imageUrl: string;
  colorId: string;
  colorName: string;
  size: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  selected: boolean;
}

type AddCartItem = Omit<CartItem, "id" | "selected">;

interface CartState {
  items: CartItem[];
  addItem: (item: AddCartItem) => void;
  setQuantity: (id: string, quantity: number) => void;
  toggleSelected: (id: string) => void;
  setAllSelected: (selected: boolean) => void;
  removeItem: (id: string) => void;
  removeSelected: () => void;
}

function cartItemId(item: Pick<CartItem, "productId" | "colorId" | "size">) {
  return `${item.productId}:${item.colorId}:${item.size}`;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (item) => set((state) => {
        const id = cartItemId(item);
        const existing = state.items.find((current) => current.id === id);

        if (existing) {
          return {
            items: state.items.map((current) => current.id === id
              ? { ...current, variantId: item.variantId ?? current.variantId, sku: item.sku ?? current.sku,
                  quantity: Math.min(99, current.quantity + item.quantity), selected: true }
              : current),
          };
        }

        return { items: [...state.items, { ...item, id, selected: true }] };
      }),
      setQuantity: (id, quantity) => set((state) => ({
        items: state.items.map((item) => item.id === id
          ? { ...item, quantity: Math.max(1, Math.min(99, quantity)) }
          : item),
      })),
      toggleSelected: (id) => set((state) => ({
        items: state.items.map((item) => item.id === id ? { ...item, selected: !item.selected } : item),
      })),
      setAllSelected: (selected) => set((state) => ({
        items: state.items.map((item) => ({ ...item, selected })),
      })),
      removeItem: (id) => set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
      removeSelected: () => set((state) => ({ items: state.items.filter((item) => !item.selected) })),
    }),
    {
      name: "for-her-cart",
      storage: createJSONStorage(() => window.localStorage),
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
