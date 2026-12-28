import assert from "node:assert/strict";
import { test } from "node:test";
import { noticeDestination } from "../src/features/admin/lib/noticeDestination.ts";

test("an order uses its admin detail link even when the reference is a code", () => {
  assert.deepEqual(noticeDestination({
    type: "ORDER_CREATED", refId: "FH001", actionUrl: "/admin/orders/42",
  }), { to: "/admin/orders/42", query: "orders" });
});

test("a tailoring notice still opens its request when the link is missing", () => {
  assert.deepEqual(noticeDestination({
    type: "TAILORING_REQUESTED", refId: "17", actionUrl: null,
  }), { to: "/admin/tailoring-requests/17", query: "tailoring" });
});

test("an order never follows a link outside order details", () => {
  for (const actionUrl of [null, "/admin/tailoring-requests/2", "https://example.org", "/admin/orders/../2"]) {
    const notice = { type: "ORDER_CREATED", refId: "7", actionUrl };
    assert.equal(noticeDestination(notice).to, "/admin/orders/7");
  }
});

test("missing detail IDs fall back to the matching list", () => {
  for (const [type, path] of [["ORDER_CREATED", "orders"], ["TAILORING_REQUESTED", "tailoring-requests"]]) {
    const notice = { type, refId: null, actionUrl: null };
    assert.equal(noticeDestination(notice).to, "/admin/" + path);
  }
});
