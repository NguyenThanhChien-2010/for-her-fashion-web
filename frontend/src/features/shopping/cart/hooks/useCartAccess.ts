import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getAccessToken, getAuthAccount } from "@/features/auth/model/auth.session";
import { useAddItem } from "./useCart";
import { shopError } from "../api/customer.api";
import { useWishlist } from "./useWishlist";

export function useCartAccess(productId?: string) {
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const [cartError, setCartError] = useState("");
  const checking = useRef(false);
  const add = useAddItem();
  const {query, mutation} = useWishlist();

  function canShop() {
    setCartError("");
    const account = getAuthAccount();
    if (!account || !getAccessToken()) {
      navigate("/account", { state: { cartReturnTo: pathname + search + hash } });
      return false;
    }
    if (account.role !== "CUSTOMER" || account.status !== "ACTIVE") {
      setCartError("Chỉ tài khoản khách hàng đang hoạt động mới có thể mua sắm.");
      return false;
    }
    return true;
  }

  async function toggleFavorite() {
    if (!productId || !canShop() || mutation.isPending) return;
    if (!query.data) {
      if ((await query.refetch()).isError) setCartError("Không tải được danh sách yêu thích.");
      return;
    }
    mutation.mutate(productId, { onError: error => setCartError(shopError(error)) });
  }

  async function addCartItem(item: {variantId: string; quantity: number}) {
    if (checking.current || !canShop()) return false;
    checking.current = true;
    try {
      await add.mutateAsync(item);
      return true;
    } catch (error) {
      setCartError(shopError(error));
      return false;
    } finally {
      checking.current = false;
    }
  }

  return { canShop, addCartItem, cartError, toggleFavorite,
    wishlisted: query.data?.some(item => item.productId === productId) ?? false,
    favoritePending: mutation.isPending || query.isLoading,
  };
}
