import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import { load } from "./helpers/load-app-module.mjs";

async function withDom(run) {
  const dom = new JSDOM('<button id="outside">Outside</button><div id="app"></div>', {
    url: "https://example.test/board-games?search=strategy&status=available&sort=popular",
  });
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    Node: globalThis.Node,
    HTMLElement: globalThis.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  };
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    Node: dom.window.Node,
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

const props = {
  statusOptions: [{ value: "available", label: "Available" }],
  categoryOptions: [{ value: "strategy", label: "Strategy" }],
  locationOptions: [{ value: "club-room", label: "Club room" }],
  selectedStatuses: ["available"],
  selectedCategories: ["strategy"],
  selectedLocations: undefined,
  appliedQuery: {
    search: "strategy",
    status: ["available"],
    category: ["strategy"],
    sort: "popular",
    pageSize: 24,
  },
  clearFiltersHref: "/board-games?search=strategy&sort=popular&page=1&pageSize=24",
  activeFilterCount: 2,
};

test("public Board Game popover renders the applied filter defaults and GET fields", async () => {
  const { BoardGameFilterDisclosure } = load(
    "src/components/(public)/board-games/BoardGameFilterDisclosure.tsx",
    {
      "next/navigation": { useRouter: () => ({ push() {} }) },
      "./AnchoredPopover.module.css": { default: { panel: "panel" } },
    },
  );
  await withDom(async ({ dom, host, root }) => {
    await act(async () => root.render(createElement(BoardGameFilterDisclosure, props)));
    const trigger = host.querySelector('button[aria-controls]');
    const panel = dom.window.document.getElementById(trigger.getAttribute("aria-controls"));
    assert.equal(trigger.getAttribute("popovertarget"), panel.id);
    assert.equal(panel.getAttribute("popover"), "auto");
    assert.deepEqual(Array.from(panel.querySelectorAll('input[type="checkbox"]'), input => input.checked), [true, true, false]);
    const form = panel.querySelector("form");
    assert.equal(form.method, "get");
    assert.equal(new URL(form.action).pathname, "/board-games");
    assert.equal(form.elements.namedItem("search").value, "strategy");
    assert.equal(form.elements.namedItem("sort").value, "popular");
  });
});
