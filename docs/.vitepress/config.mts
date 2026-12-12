import { defineConfig } from "vitepress";
import { configureMath, renderForSearch } from "./math.mjs";
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const docsRoot = dirname(fileURLToPath(import.meta.url));

function noteItems(directory: string) {
  const folder = join(docsRoot, "..", directory);
  return readdirSync(folder)
    .filter((file) => file.endsWith(".md"))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((file) => {
      const source = readFileSync(join(folder, file), "utf8");
      const heading = source.match(/^#\s+(.+)$/m)?.[1]?.trim();
      const slug = basename(file, ".md");
      return {
        text: heading ?? slug,
        link: `/${directory}/${slug}`,
      };
    });
}

export default defineConfig({
  title: "The Quantum Notebook",
  description: "A personal notebook exploring quantum science and technology.",
  base: "/quantum-notebook/",
  cleanUrls: true,
  markdown: { config: configureMath },
  // Defence in depth: fail the build if any KaTeX error span is rendered.
  transformHtml(code, id) {
    const m = code.match(/class="katex-error"[^>]*title="([^"]*)"/);
    if (m) throw new Error(`KaTeX error in ${id}: ${m[1]}`);
  },
  themeConfig: {
    siteTitle: "The Quantum Notebook",
    nav: [
      { text: "Home", link: "/" },
      {
        text: "Quantum Mechanics",
        link: "/quantum-mechanics-notes/01-introduction-to-old-quantum-theory",
      },
      {
        text: "Quantum Computing",
        link: "/quantum-computing-and-information-notes/01-why-quantum-computing",
      },
    ],
    sidebar: {
      "/quantum-mechanics-notes/": [
        {
          text: "Quantum Mechanics",
          items: noteItems("quantum-mechanics-notes"),
        },
      ],
      "/quantum-computing-and-information-notes/": [
        {
          text: "Quantum Computing & Information",
          items: noteItems("quantum-computing-and-information-notes"),
        },
      ],
    },
    socialLinks: [
      {
        icon: "github",
        link: "https://github.com/aadityarshah",
      },
    ],
    search: { provider: "local", options: { _render: renderForSearch } },
    outline: "deep",
    footer: {
      message: "Notes authored and maintained by Aaditya Shah.",
      copyright: "Copyright © Aaditya Shah",
    },
  },
});
