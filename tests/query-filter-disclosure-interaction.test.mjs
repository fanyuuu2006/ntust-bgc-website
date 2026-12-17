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

test("filter trigger and contents use the browser popover contract", async () => {
  const { QueryFilterDisclosure } = load(
    "src/components/query/QueryFilterDisclosure.tsx",
    { "./AnchoredPopover.module.css": { default: { panel: "panel" } } },
  );
  await withDom(async ({ dom, host, root }) => {
    await act(async () => root.render(createElement(
      QueryFilterDisclosure,
      { label: "篩選" },
      createElement("button", { type: "button" }, "套用篩選"),
    )));
    const trigger = host.querySelector('button[aria-controls]');
    const panel = dom.window.document.getElementById(trigger.getAttribute("aria-controls"));
    assert.equal(trigger.getAttribute("popovertarget"), panel.id);
    assert.equal(trigger.type, "button");
    assert.equal(panel.getAttribute("popover"), "auto");
    assert.equal(panel.textContent, "套用篩選");
    assert.equal(host.querySelectorAll("[popover]").length, 1);
  });
});
