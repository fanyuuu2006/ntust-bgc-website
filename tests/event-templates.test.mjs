import test from "node:test";
import assert from "node:assert/strict";
import { load } from "./helpers/load-app-module.mjs";

test("event templates validate reusable content and never require event dates", async () => {
  let payload;
  const { eventTemplatesService } = load("src/services/events/event-templates.service.ts", {
    "@/repositories/event-templates.repository": { eventTemplatesRepository: { create: async (value) => { payload = value; return value; }, updateById: async () => null, findMany: async () => [], findById: async () => null, deleteById: async () => {} } },
  });
  await eventTemplatesService.create({ name: "週末桌遊", description: "說明", description_format: "plain_text", rich_description: null, calendar_color: null });
  assert.equal(payload.name, "週末桌遊");
  assert.equal("start_time" in payload, false);
  assert.equal("publication_status" in payload, false);
});

test("template admin API remains protected and isolated from public event routes", async () => {
  const source = await import("node:fs/promises").then(({ readFile }) => readFile("src/app/api/admin/event-templates/route.ts", "utf8"));
  assert.match(source, /authorizeAdminRequest/);
  assert.doesNotMatch(source, /publication_status/);
});

test("template text and image updates keep the stored summary consistent", async () => {
  const previousOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://images.example.test";
  try {
    const repo = { create: async (payload) => payload, updateById: async (_id, payload) => payload };
    const { eventTemplatesService } = load("src/services/events/event-templates.service.ts", {
      "@/repositories/event-templates.repository": { eventTemplatesRepository: repo },
    });
    const source = "https://images.example.test/storage/v1/object/public/rich-content-images/uploads/2026/12/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png";
    const image = { type: "image", attrs: { src: source, alt: "", caption: null, decorative: true } };
    const document = { type: "doc", content: [image] };
    const created = await eventTemplatesService.create({ name: "圖片範本", description_format: "rich_text_v1", rich_description: document });
    assert.equal(created.description_format, "rich_text_v1");
    assert.deepEqual(created.rich_description, document);
    assert.equal(created.description, null);
    assert.deepEqual(await eventTemplatesService.update("isolated-template", { name: "新版名稱" }), { name: "新版名稱" });
    const edited = await eventTemplatesService.update("isolated-template", {
      description_format: "rich_text_v1",
      rich_description: { type: "doc", content: [image, { type: "paragraph", content: [{ type: "text", text: "改過的桌遊說明" }] }] },
    });
    assert.equal(edited.description, "\n\n改過的桌遊說明");
    const emptied = await eventTemplatesService.update("isolated-template", {
      description_format: "rich_text_v1", rich_description: { type: "doc", content: [{ type: "paragraph" }] },
    });
    assert.deepEqual(emptied, { description: null, description_format: "plain_text", rich_description: null });
  } finally {
    if (previousOrigin === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = previousOrigin;
  }
});
