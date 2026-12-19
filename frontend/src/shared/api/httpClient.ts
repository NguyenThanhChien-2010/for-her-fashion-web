import * as session from "@/features/auth/model/auth.session";
import { env } from "@/shared/config/env";
import { createHttpClients } from "./createHttpClients";

export const { httpClient } = createHttpClients(env.apiBaseUrl, session);
