import { Node } from "@tiptap/react";
import { resolveMediaDisplayUrl } from "@/libs/media/media-url";
import { canonicalEditorContent } from "./editor-document";
import { normalizeRichImageNode } from "./image";

export const RichContentImageExtension = Node.create({
  name: "image",
  group: "block",
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      src: { default: null },
      alt: { default: "" },
      caption: { default: null },
      // null 代表舊格式圖片；新插入圖片會明確記錄尚未設定的非裝飾狀態。
      decorative: { default: null },
    };
  },
  // 不接受貼入 HTML 成為受信任圖片；只接受未來 upload API 產生的 canonical node。
  parseHTML() { return []; },
  renderHTML({ node }) {
    const image = normalizeRichImageNode(canonicalEditorContent(node.toJSON()));
    const src = image && resolveMediaDisplayUrl(image.attrs.src);
    if (!image || !src) return ["div", { "data-media": "invalid-image" }, "無效圖片"];
    return [
      "figure",
      { "data-media": "image", class: "rich-content-image rich-editor-image" },
      ["img", {
        src,
        alt: image.attrs.alt,
        draggable: "false",
      }],
      ...(image.attrs.caption
        ? [["figcaption", {}, image.attrs.caption]]
        : []),
    ];
  },
});
