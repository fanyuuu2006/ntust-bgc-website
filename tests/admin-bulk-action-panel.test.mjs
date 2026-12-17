import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import { load } from "./helpers/load-app-module.mjs";

async function withDom(run) {
  const dom = new JSDOM('<button id="outside">Outside</button><div id="app"></div>', {
    url: "https://example.test/admin/board-games",
  });
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    HTMLElement: globalThis.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  };
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  const host = dom.window.document.querySelector("#app");
  const root = createRoot(host);

  try {
    await run({ dom, host, root });
  } finally {
    await act(async () => root.unmount());
    Object.assign(globalThis, previous);
    dom.window.close();
  }
}

function renderPanel(AdminBulkActionBar, props = {}) {
  return createElement(
    AdminBulkActionBar,
    {
      selectedCount: 2,
      onClear: () => {},
      mobileMode: true,
      onMobileModeChange: () => {},
      selectPage: "全選本頁",
      summary: "顯示 1–20，共 25 筆",
      desktopBreakpoint: "xl",
      ...props,
    },
    createElement("button", { type: "button" }, "套用變更"),
  );
}

const loadBar = () => load(
  "src/components/(admin)/admin/AdminBulkActionBar.tsx",
  { "./AnchoredPopover.module.css": { default: { panel: "panel" } } },
).AdminBulkActionBar;

test("mobile batch controls share one toolbar and delegate dismissal to a native popover", async () => {
  const AdminBulkActionBar = loadBar();
  await withDom(async ({ host, root }) => {
    await act(async () => root.render(renderPanel(AdminBulkActionBar)));
    const toolbar = host.querySelector("[data-selection-toolbar]");
    const trigger = toolbar.querySelector('button[popovertarget]');
    const panel = host.querySelector("[popover]");
    assert.equal(trigger.getAttribute("popovertarget"), panel.id);
    assert.equal(panel.getAttribute("popover"), "auto");
    assert.equal(panel.textContent, "套用變更");
    assert.equal(trigger.disabled, false);
    assert.match(toolbar.textContent, /全選本頁.*已選 2 筆/);
  });
});

test("browsing shows the summary and selection entry, and zero selection disables batch operations", async () => {
  const AdminBulkActionBar = loadBar();
  await withDom(async ({ host, root }) => {
    await act(async () => root.render(renderPanel(AdminBulkActionBar, { mobileMode: false, selectedCount: 0 })));
    const toolbar = host.querySelector("[data-selection-toolbar]");
    assert.match(toolbar.textContent, /共 25 筆選取/);
    assert.equal(toolbar.querySelector("[popover]"), null);

    await act(async () => root.render(renderPanel(AdminBulkActionBar, { selectedCount: 0 })));
    assert.equal(toolbar.querySelector('button[popovertarget]').disabled, true);
    assert.match(toolbar.textContent, /完成/);
  });
});
