import { useRef, useState } from "react";
import { isAxiosError } from "axios";
import { useLocation, useNavigate } from "react-router-dom";
import { getAccessToken, getAuthAccount, type AuthAccount } from "@/features/auth/model/auth.session";
import { httpClient } from "@/shared/api/httpClient";
import { useCartStore } from "./cart.store";

export function useCartAccess() {
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const [cartError, setCartError] = useState("");
  const checking = useRef(false);
  const addItem = useCartStore(state => state.addItem);

  function login() {
    navigate("/account", { state: { cartReturnTo: pathname + search + hash } });
    return false;
  }

  function canShop() {
    setCartError("");
    const account = getAuthAccount();
    if (!account || !getAccessToken()) return login();
    if (account.role !== "CUSTOMER") {
      setCartError("Chỉ tài khoản khách hàng mới có thể thêm sản phẩm vào giỏ.");
      return false;
    }
    return true;
  }

  async function addCartItem(item: Parameters<typeof addItem>[0]) {
    if (checking.current || !canShop()) return false;
    checking.current = true;
    try {
      const { data } = await httpClient.get<{ data: AuthAccount }>("/me");
      if (!getAccessToken() || data.data.id !== getAuthAccount()?.id) return login();
      if (data.data.role !== "CUSTOMER" || data.data.status !== "ACTIVE") {
        setCartError("Tài khoản chưa đủ điều kiện mua hàng.");
        return false;
      }
      addItem(item);
      return true;
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 401) return login();
      setCartError("Không thể xác nhận phiên đăng nhập. Vui lòng thử lại.");
      return false;
    } finally {
      checking.current = false;
    }
  }

  return { canShop, addCartItem, cartError };
}
