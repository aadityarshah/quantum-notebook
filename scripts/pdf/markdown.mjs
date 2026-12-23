/** Turn the notes of one collection into the Markdown that Pandoc typesets. */
import { describe } from "../../docs/.vitepress/bibliography.mjs";
import {
  citation,
  indexNotes,
  mapSegments,
  reference,
  statementLine,
} from "../../docs/.vitepress/latex.mjs";
import { texToPlainText } from "../../docs/.vitepress/math.mjs";
import { circuits } from "./circuits.mjs";

/** The heading anchors VitePress generates, so one link works in both. */
const anchor = (text) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/^(\d)/, "_$1")
    .toLowerCase();

const raw = (tex) => `\n\`\`\`{=latex}\n${tex}\n\`\`\`\n`;
const statement = (title, body) =>
  `${raw(`\\begin{statement}{${title}}`)}\n${body}${raw("\\end{statement}")}`;

/** The index just past the brace group that opens at `start`. */
function groupEnd(tex, start) {
  let depth = 0;
  for (let i = start; i < tex.length; i++) {
    if (tex[i] === "\\") i++;
    else if (tex[i] === "{") depth++;
    else if (tex[i] === "}" && --depth === 0) return i + 1;
  }
  return tex.length;
}

/**
 * Pandoc wraps a heading that has raw LaTeX in a second \texorpdfstring whose
 * bookmark text leaves that LaTeX out. Drop the outer one, keeping ours.
 */
export function unwrapHeadings(tex) {
  const heading =
    /\\(?:chapter|section|subsection|subsubsection|paragraph)\*?\{(?=\\texorpdfstring\{)/g;
  let out = "";
  let done = 0;
  for (const match of tex.matchAll(heading)) {
    const at = match.index + match[0].length;
    const first = at + "\\texorpdfstring".length;
    const middle = groupEnd(tex, first);
    const end = groupEnd(tex, middle);
    const rich = tex.slice(first + 1, middle - 1);
    if (!rich.includes("\\texorpdfstring")) continue;
    out += tex.slice(done, at) + rich;
    done = end;
  }
  return out + tex.slice(done);
}

/** The cited works, numbered as on the site, as a closing chapter. */
function bibliography({ bib, cited }) {
  if (!cited.size) return "";
  const items = [...cited.keys()].map((key) => {
    const { text, url } = describe(bib.get(key), (s) => `\\emph{${s}}`);
    const escaped = text.replace(/(?<!\\)([&%#])/g, "\\$1");
    return `\\bibitem{${key}} ${escaped}${url ? ` \\url{${url}}` : ""}`;
  });
  return `\n\n${raw(
    [
      "\\cleardoublepage\\phantomsection",
      "\\addcontentsline{toc}{chapter}{Bibliography}",
      `\\begin{thebibliography}{${cited.size}}`,
      ...items,
      "\\end{thebibliography}",
    ].join("\n"),
  )}`;
}

/** Applies `change` to every line outside fenced code blocks. */
function outsideFences(source, change) {
  let fenced = false;
  return source
    .split("\n")
    .map((line) => {
      if (/^\s*```/.test(line)) fenced = !fenced;
      return fenced ? line : change(line);
    })
    .join("\n");
}

/**
 * `notes` is [{ slug, source }]. Returns the combined Markdown and a list of
 * warnings for links that point nowhere.
 */
export function toBook(notes, image, bib) {
  const index = indexNotes(notes, bib);
  const ids = new Set();
  const links = [];

  const parts = notes.map(({ slug, source }) => {
    let s = source.replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n/, "");

    // Give every heading an id that is unique across the whole book.
    const seen = new Map();
    let chapter = true;
    s = outsideFences(s, (line) => {
      const heading = line.match(/^(#{1,6})\s+(.+?)\s*$/);
      if (!heading) return line;
      const base = anchor(heading[2]);
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      const id = `${slug}--${n ? `${base}-${n}` : base}`;
      ids.add(id);
      if (chapter) ids.add(slug);
      const attributes = `#${chapter ? slug : id}`;
      chapter = false;
      const extra = heading[2] === "References" ? " .unnumbered" : "";
      // The book numbers headings itself, so drop a hand-typed "1. ".
      // PDF bookmarks cannot typeset math, so give them a plain-text form.
      const text = heading[2]
        .replace(/^\d+\.\s+/, "")
        .replace(
          /\$([^$]+)\$/g,
          (_, tex) =>
            `\`\\texorpdfstring{$${tex}$}{${texToPlainText(tex)}}\`{=latex}`,
        );
      return `${heading[1]} ${text} {${attributes}${extra}}`;
    });

    // ](./other.md#section) and ](#section) become references within the book.
    s = s.replace(
      /\]\((?:\.\/([^)#]+)\.md)?(?:#([^)]*))?\)/g,
      (match, file, section) => {
        if (!file && !section) return match;
        const target = file ?? slug;
        const id = section ? `${target}--${decodeURI(section)}` : target;
        links.push({ from: slug, id });
        return `](#${id})`;
      },
    );

    // Statements become raw LaTeX around Markdown; references stay LaTeX.
    s = mapSegments(s, {
      text: (part) =>
        part
          .replace(statementLine, (_, edge, env, title, label) =>
            raw(
              `\\${edge}{${env}}${title ? `[{${title}}]` : ""}${label ? `\\label{${label}}` : ""}`,
            ),
          )
          .replace(reference, (_, command, label) => {
            const name = index.labels.get(label)?.name;
            const tex =
              command === "cref" && name
                ? `\\hyperref[${label}]{${name}~\\ref*{${label}}}`
                : `\\${command === "cref" ? "ref" : command}{${label}}`;
            return `\`${tex}\`{=latex}`;
          })
          .replace(
            citation,
            (_, keys) => `\`\\cite{${keys.replace(/\s/g, "")}}\`{=latex}`,
          ),
    });

    // Blank lines inside display math would end the paragraph in LaTeX.
    s = s.replace(/\$\$([\s\S]*?)\$\$/g, (m) => m.replace(/\n(\s*\n)+/g, "\n"));
    // Text-drawn circuits that have a quantikz version.
    s = s.replace(/^```text\n([\s\S]*?)^```$/gm, (block, body) => {
      const hit = circuits.find(([key]) => body.includes(key));
      return hit
        ? raw(
            `\\begin{center}\\begin{quantikz}\n${hit[1]}\n\\end{quantikz}\\end{center}`,
          )
        : block;
    });
    // > [!NOTE] Title, and ::: info Title, become titled statements.
    s = s.replace(
      /^> \[!(\w+)\][ \t]*(.*)\n((?:>.*(?:\n|$))*)/gm,
      (_, kind, title, body) =>
        statement(
          title.trim() || kind[0] + kind.slice(1).toLowerCase(),
          body.replace(/^> ?/gm, ""),
        ),
    );
    s = s.replace(
      /^::: *\w+ *(.*)\n([\s\S]*?)^:::[ \t]*$/gm,
      (_, title, body) => statement(title.trim() || "Note", body),
    );
    s = s.replace(
      /<img\s+src="([^"]+)"[^>]*>|!\[[^\]]*\]\(([^)\s]+)\)/g,
      (_, a, b) =>
        raw(
          `\\begin{center}\\includegraphics[width=0.55\\linewidth,height=0.32\\textheight,keepaspectratio]{${image(a ?? b)}}\\end{center}`,
        ),
    );
    return s;
  });

  // The first heading of a note is labelled with the note's own name.
  const warnings = links
    .filter(({ id }) => !ids.has(id))
    .map(({ from, id }) => `${from}: no heading matches the link "${id}"`)
    .concat(index.problems);
  return {
    markdown: parts.join("\n\n") + bibliography(index),
    warnings,
  };
}
