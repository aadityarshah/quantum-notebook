import { defineConfig } from "vitepress";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readCollections } from "./collections.mjs";
import { configureLatex } from "./latex.mjs";
import { configureMath, renderForSearch } from "./math.mjs";

const notesDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "notes",
);
const collections = readCollections(notesDir);

// Local development and previews serve the site at "/". Deployment sets
// LIBRARY_BASE to the project-site path, e.g. "/library/".
const base = process.env.LIBRARY_BASE ?? "/";
if (!/^\/(.*\/)?$/.test(base)) {
  throw new Error(`LIBRARY_BASE must start and end with "/", got "${base}"`);
}

const repository = "https://github.com/aadityarshah/library";

export default defineConfig({
  title: "Library",
  description:
    "An open library of academic notes: structured explanations, definitions, derivations and worked examples.",
  base,
  cleanUrls: true,
  head: [
    ["link", { rel: "icon", type: "image/svg+xml", href: `${base}icon.svg` }],
  ],
  // sync-docs assembles the site source (landing page, notes, assets) here.
  srcDir: "content",
  markdown: {
    config: (md) => {
      configureMath(md);
      configureLatex(md, notesDir);
    },
  },
  // Defence in depth: fail the build if any KaTeX error span is rendered.
  transformHtml(code, id) {
    const m = code.match(/class="katex-error"[^>]*title="([^"]*)"/);
    if (m) throw new Error(`KaTeX error in ${id}: ${m[1]}`);
  },
  themeConfig: {
    logo: { src: "/icon.svg", alt: "" },
    siteTitle: "Library",
    sidebar: Object.fromEntries(
      collections.map((c) => [
        c.link,
        [
          {
            text: c.title,
            items: c.notes.map((n) => ({ text: n.title, link: n.link })),
          },
        ],
      ]),
    ),
    socialLinks: [
      {
        icon: "github",
        link: repository,
      },
    ],
    search: { provider: "local", options: { _render: renderForSearch } },
    outline: "deep",
    footer: {
      message: `Notes are licensed under <a href="${repository}/blob/main/LICENSE-CONTENT.txt">CC BY 4.0</a>. Initial collections written by Aaditya Shah.`,
    },
  },
});
