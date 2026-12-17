import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { load } from "./helpers/load-app-module.mjs";

async function withExport(run, { fetchExport = globalThis.fetch } = {}) {
  const dom = new JSDOM('<button id="outside">Outside</button><div id="app"></div>', {
    url: "https://example.test/admin/memberships?status=pending&page=3",
  });
  const window = dom.window;
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; this.querySelector("button").focus(); };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  const globals = {
    window, document: window.document, HTMLElement: window.HTMLElement, FormData: window.FormData,
    requestAnimationFrame: (callback) => callback(),
    IS_REACT_ACT_ENVIRONMENT: true, fetch: fetchExport,
  };
  const previous = Object.fromEntries(Object.keys(globals).map((key) => [key, globalThis[key]]));
  Object.assign(globalThis, globals);
  const host = window.document.querySelector("#app");
  const root = createRoot(host);
  try {
    const { AdminExportMenu } = load("src/components/(admin)/admin/exports/AdminExportMenu.tsx", {
      "@/contexts/ToastContext": { useToast: () => ({ showToast() {} }) },
    });
    await act(async () => root.render(createElement(AdminExportMenu, {
      domain: "memberships",
      years: [{ id: "year-115", year: "115" }],
    })));
    const trigger = host.querySelector('button[aria-haspopup="dialog"]');
    trigger.focus();
    await act(async () => trigger.click());
    const dialog = host.querySelector("dialog");
    await run({ window, host, trigger, dialog });
  } finally {
    await act(async () => root.unmount());
    Object.assign(globalThis, previous);
    window.close();
  }
}

test("export starts from all years and statuses and defaults to typed Excel", async () => {
  await withExport(async ({ dialog, window, trigger }) => {
    assert.equal(dialog.open, true);
    assert.equal(dialog.querySelector('[name="academic_year_id"]').value, "");
    assert.equal(dialog.querySelector('[name="status"]').value, "");
    const format = dialog.querySelector("select:not([name])");
    assert.equal(format.value, "xlsx");
    assert.deepEqual([...format.options].map(({ value }) => value), ["xlsx", "csv", "json"]);

    await act(async () => dialog.dispatchEvent(new window.Event("cancel", { cancelable: true })));
    assert.equal(dialog.open, false);
    assert.equal(window.document.activeElement, trigger);
  });
});

test("the list URL does not block or populate independent export", async () => {
  await withExport(async ({ dialog, window }) => {
    assert.equal(dialog.querySelector('[type="submit"]').disabled, false);
    assert.equal(dialog.querySelector('[name="status"]').value, "");
    assert.equal(window.location.search, "?status=pending&page=3");
  });
});

test("download posts only chosen export settings once and permits cancellation", async () => {
  const calls = [];
  await withExport(async ({ dialog, window, trigger }) => {
    const form = dialog.querySelector("form");
    form.elements.status.value = "active";
    form.elements.academic_year_id.value = "year-115";
    const submit = () => form.dispatchEvent(new window.Event("submit", { cancelable: true, bubbles: true }));
    await act(async () => { submit(); submit(); });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "/api/admin/exports/memberships");
    assert.equal(calls[0].method, "POST");
    assert.deepEqual(JSON.parse(calls[0].body), { format: "xlsx", filters: { academic_year_id: "year-115", status: "active" } });
    assert.equal(form.getAttribute("aria-busy"), "true");
    await act(async () => dialog.dispatchEvent(new window.Event("cancel", { cancelable: true })));
    assert.equal(calls[0].signal.aborted, true);
    assert.equal(dialog.open, false);
    assert.equal(window.document.activeElement, trigger);
    assert.equal(window.location.search, "?status=pending&page=3");
  }, {
    fetchExport: (url, { signal, method, body }) => {
      calls.push({ url, signal, method, body });
      return new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted"))));
    },
  });
});

test("a failed download stays in context and lets an officer retry", async () => {
  await withExport(async ({ dialog, window }) => {
    dialog.querySelector('[name="status"]').value = "active";
    await act(async () => dialog.querySelector("form").dispatchEvent(new window.Event("submit", { cancelable: true, bubbles: true })));
    assert.equal(dialog.open, true);
    assert.match(dialog.querySelector("[role=alert]").textContent, /請縮小搜尋/);
    assert.equal(dialog.querySelector('[type="submit"]').disabled, false);
    assert.equal(dialog.querySelector('[name="status"]').value, "active");
  }, {
    fetchExport: async () => Response.json({ message: "請縮小搜尋範圍" }, { status: 422 }),
  });
});
