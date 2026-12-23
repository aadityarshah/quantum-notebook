import { existsSync } from "node:fs";
import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { writePrintPages } from "./print-pages.mjs";

// notes/ holds every collection (notes/<subject>/<area>/<collection>/) and
// assets/ is shared. VitePress builds from docs/content/, a git-ignored copy
// of the landing page and the notes, so URLs mirror notes/. Assets are copied
// to docs/assets/, which notes reach with the same relative path as in the
// source tree (../../../../assets/...), and to docs/content/assets/ so the
// dev server can serve them.
// Each collection's index.md is metadata only (title, subject, area, order)
// and is not published.
await rm("docs/content", { recursive: true, force: true });
await rm("docs/assets", { recursive: true, force: true });
await mkdir("docs/content", { recursive: true });
await cp("docs/index.md", "docs/content/index.md");
await cp("assets", "docs/assets", { recursive: true });
// The dev server serves images from the site source, so keep a copy there too.
await cp("assets", "docs/content/assets", { recursive: true });
await cp("notes", "docs/content", {
  recursive: true,
  filter: (source) => !/[\\/]index\.md$/.test(source),
});

// One page per collection with all its notes, for saving as a PDF.
await writePrintPages("notes", "docs/content");

// Files served as they are, such as the site icon.
await cp("docs/public", "docs/content/public", { recursive: true });

// Typeset collection PDFs, if `npm run pdf` has built them.
if (existsSync("pdf")) {
  await cp("pdf", "docs/content/public/pdf", { recursive: true });
}

// Remove copies left by earlier layouts.
await rm("docs/_notes", { recursive: true, force: true });
for (const entry of await readdir("docs", { withFileTypes: true })) {
  if (entry.isDirectory() && entry.name.endsWith("-notes")) {
    await rm(`docs/${entry.name}`, { recursive: true, force: true });
  }
}
