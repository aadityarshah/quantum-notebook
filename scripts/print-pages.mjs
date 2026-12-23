// Writes two pages per collection into docs/content/: print.md, every note on
// one page for printing from the browser, and pdf.md, the reader for the typeset
// PDF. Generated, never committed.
import { readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { indexNotes, toWeb } from "../docs/.vitepress/latex.mjs";
import { readCollections } from "../docs/.vitepress/collections.mjs";

const escape = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** `](./05-note.md#part)` -> `](#link:05-note:part)`, resolved by PrintPage. */
const localiseLinks = (markdown) =>
  markdown.replace(
    /\]\(\.\/([^)\s#]+)\.md(?:#([^)\s]+))?\)/g,
    (_, slug, anchor) => `](#link:${slug}:${anchor ?? ""})`,
  );

export async function writePrintPages(notesDir, contentDir) {
  for (const collection of readCollections(notesDir)) {
    const contents = collection.notes
      .map(
        (note) => `<li><a href="#${note.slug}">${escape(note.title)}</a></li>`,
      )
      .join("\n");

    const sources = await Promise.all(
      collection.notes.map(async ({ slug }) => ({
        slug,
        source: await readFile(
          join(notesDir, collection.dir, `${slug}.md`),
          "utf8",
        ),
      })),
    );
    const index = indexNotes(sources);
    const notes = [];
    for (const [i, note] of collection.notes.entries()) {
      const body = toWeb(
        sources[i].source,
        i + 1,
        index,
        (_, label) => `#${label}`,
      )
        .replace(/\r\n/g, "\n")
        .replace(/^---\n[\s\S]*?\n---\n/, "")
        .trim();
      // The blank lines let Markdown be parsed inside the HTML wrapper.
      notes.push(
        `<section class="print-note" id="${note.slug}">\n\n${localiseLinks(body)}\n\n</section>`,
      );
    }

    const page = `---
layout: print-collection
sidebar: false
search: false
title: ${JSON.stringify(collection.title)}
---

<header class="print-cover">
<p class="print-kicker">${escape(collection.subject.title)} · ${escape(collection.area.title)}</p>
<p class="print-title">${escape(collection.title)}</p>
<ol class="print-contents">
${contents}
</ol>
<p class="print-licence">Text licensed under CC BY 4.0. Some figures may be under other terms.</p>
</header>

${notes.join("\n\n")}
`;
    await writeFile(join(contentDir, collection.dir, "print.md"), page);

    // The in-site reader for the typeset PDF.
    await writeFile(
      join(contentDir, collection.dir, "pdf.md"),
      `---
layout: pdf-viewer
sidebar: false
search: false
footer: false
title: ${JSON.stringify(collection.title)}
pdf: /pdf/${basename(collection.dir)}.pdf
---
`,
    );
  }
}
