import { test } from "node:test";
import assert from "node:assert/strict";
import * as session from "../src/features/auth/model/auth.session.ts";
import { createHttpClients } from "../src/shared/api/createHttpClients.ts";
import axios from "axios";

// Exercise the real interceptors and session code with in-memory storage and HTTP adapters.
function setup(remember = false) {
  const storage = () => {
    const values = new Map();
    return {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: key => values.delete(key),
    };
  };
  const window = { sessionStorage: storage(), localStorage: storage() };
  globalThis.window = window;
  const account = { id: "1", fullName: "Test", email: "test@example.test", role: "ADMIN", status: "ACTIVE" };
  session.saveAuthSession({ account, accessToken: "old-access", refreshToken: "old-refresh" }, remember);
  const { httpClient, refreshClient } = createHttpClients("/api/v1", session);
  const respond = (config, data, status = 200) => {
    const response = { config, status, data, headers: {}, statusText: "" };
    if (status >= 400) throw new axios.AxiosError("HTTP error", "ERR_BAD_RESPONSE", config, null, response);
    return response;
  };
  let refreshCalls = 0;
  refreshClient.defaults.adapter = async config => {
    refreshCalls++;
    await new Promise(resolve => setTimeout(resolve, 5));
    return respond(config, { data: { account, accessToken: "new-access", refreshToken: "new-refresh" } });
  };
  httpClient.defaults.adapter = async config =>
    respond(config, { ok: true }, config.headers.Authorization === "Bearer new-access" ? 200 : 401);
  return { session, window, httpClient, refresh: refreshClient, respond, account, calls: () => refreshCalls };
}

test("concurrent expired requests share one refresh and both retry", async () => {
  const ctx = setup();
  const results = await Promise.all([ctx.httpClient.get("/admin/categories"), ctx.httpClient.get("/admin/products")]);
  assert.equal(results.every(response => response.status === 200), true);
  assert.equal(ctx.calls(), 1);
  assert.equal(ctx.session.getRefreshToken(), "new-refresh");
});

test("refresh preserves remember-me storage", async () => {
  const ctx = setup(true);
  await ctx.httpClient.get("/admin/categories");
  assert.equal(ctx.window.localStorage.getItem("forher.accessToken"), "new-access");
  assert.equal(ctx.window.sessionStorage.getItem("forher.accessToken"), null);
});

test("refresh rejection clears the expired session", async () => {
  const ctx = setup();
  ctx.refresh.defaults.adapter = async config => ctx.respond(config, {}, 401);
  await assert.rejects(ctx.httpClient.get("/admin/categories"));
  assert.equal(ctx.session.getAccessToken(), null);
  assert.equal(ctx.session.getAuthAccount(), null);
});

test("temporary refresh failure preserves the session", async () => {
  const ctx = setup();
  ctx.refresh.defaults.adapter = async () => { throw new Error("Network unavailable"); };
  await assert.rejects(ctx.httpClient.get("/admin/categories"));
  assert.equal(ctx.session.getRefreshToken(), "old-refresh");
});

test("a retried unauthorized request cannot loop", async () => {
  const ctx = setup();
  let attempts = 0;
  ctx.httpClient.defaults.adapter = async config => { attempts++; return ctx.respond(config, {}, 401); };
  await assert.rejects(ctx.httpClient.get("/admin/categories"));
  assert.equal(attempts, 2);
  assert.equal(ctx.calls(), 1);
});

test("login failure does not refresh an unrelated session", async () => {
  const ctx = setup();
  await assert.rejects(ctx.httpClient.post("/auth/login", {}));
  assert.equal(ctx.calls(), 0);
});

test("logging out during refresh cannot restore the old session", async () => {
  const ctx = setup();
  ctx.refresh.defaults.adapter = async config => {
    ctx.session.clearAuthSession();
    return ctx.respond(config, { data: { account: ctx.account, accessToken: "new", refreshToken: "new" } });
  };
  await assert.rejects(ctx.httpClient.get("/admin/categories"));
  assert.equal(ctx.session.getAccessToken(), null);
});
