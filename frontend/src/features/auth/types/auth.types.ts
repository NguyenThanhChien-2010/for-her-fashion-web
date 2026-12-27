import type { AuthAccount } from "../model/auth.session";

export interface ActionResult {
  status: string;
  message: string;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  account: AuthAccount;
}
