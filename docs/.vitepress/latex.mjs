/**
 * LaTeX statement environments and references in notes:
 *
 *   \begin{definition}[Hilbert space]\label{def:hilbert}
 *   ...
 *   \end{definition}
 *
 *   \ref{def:hilbert}  \cref{def:hilbert}  \eqref{eq:norm}
 *
 * The PDF hands these to LaTeX. This module numbers them the same way for the
 * site: a chapter is a note's position in its collection, statements share one
 * counter per chapter, and every display equation takes an equation number.
 */
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

export const environments = {
  theorem: "Theorem",
  lemma: "Lemma",
  proposition: "Proposition",
  corollary: "Corollary",
  postulate: "Postulate",
  definition: "Definition",
  example: "Example",
  remark: "Remark",
};

const names = [...Object.keys(environments), "proof"].join("|");

/** A `\begin{...}[title]\label{...}` or `\end{...}` line. */
export const statementLine = new RegExp(
  String.raw`^\\(begin|end)\{(${names})\}(?:\[(.*?)\])?[ \t]*(?:\\label\{([^}]+)\})?[ \t]*$`,
  "gm",
);
export const reference = /\\(ref|cref|eqref)\{([^}]+)\}/g;

/**
 * Splits Markdown into code, display math and everything else. Inline math stays
 * with the text, so a statement title may contain it.
 */
const segments =
  /(^[ \t>]*```[\s\S]*?^[ \t>]*```[^\n]*$|`[^`\n]*`|\$\$[\s\S]*?\$\$)/gm;

/** Applies a function to each segment of the given kind. */
export function mapSegments(source, handlers) {
  return source
    .split(segments)
    .map((part, i) => {
      const kind =
        i % 2 === 0 ? "text" : part.startsWith("$") ? "display" : "code";
      return handlers[kind] ? handlers[kind](part) : part;
    })
    .join("");
}

/** `notes` is [{ slug, source }] in book order. */
export function indexNotes(notes) {
  const labels = new Map();
  const problems = [];
  const used = [];
  const define = (label, entry) => {
    if (labels.has(label))
      problems.push(`${entry.slug}: the label "${label}" is defined twice`);
    else labels.set(label, entry);
  };

  notes.forEach(({ slug, source }, i) => {
    const count = { statement: 0, equation: 0 };
    const number = (kind) => `${i + 1}.${++count[kind]}`;
    const uses = (part) => {
      for (const [, , label] of part.matchAll(reference))
        used.push({ slug, label });
    };
    mapSegments(source.replace(/\r\n/g, "\n"), {
      text(part) {
        uses(part);
        for (const [, edge, env, , label] of part.matchAll(statementLine)) {
          if (edge !== "begin" || env === "proof") continue;
          const n = number("statement");
          if (label)
            define(label, { slug, number: n, name: environments[env] });
        }
        return part;
      },
      display(part) {
        uses(part);
        const n = number("equation");
        for (const [, label] of part.matchAll(/\\label\{([^}]+)\}/g))
          define(label, { slug, number: n, name: "Equation" });
        return part;
      },
    });
  });

  for (const { slug, label } of used)
    if (!labels.has(label))
      problems.push(`${slug}: nothing is labelled "${label}"`);
  return { labels, problems };
}

/**
 * Markdown for the site. `chapter` is the note's position in its collection and
 * `href(entry, label)` the link to a labelled item.
 */
export function toWeb(source, chapter, { labels }, href) {
  const link = (_, command, label) => {
    const entry = labels.get(label);
    if (!entry) return "**??**";
    const text =
      command === "cref"
        ? `${entry.name} ${entry.number}`
        : command === "eqref"
          ? `(${entry.number})`
          : entry.number;
    return `[${text}](${href(entry, label)})`;
  };

  // Statements are numbered by position, so count them as they are replaced.
  let statements = 0;
  let equations = 0;
  return mapSegments(source.replace(/\r\n/g, "\n"), {
    text: (part) =>
      part
        .replace(statementLine, (_, edge, env, title, label) => {
          const proof = env === "proof";
          if (edge === "end") return proof ? "\n∎\n\n</div>\n" : "\n</div>\n";
          const id = label ? ` id="${label}"` : "";
          const heading = proof
            ? `*${title ?? "Proof"}.*`
            : `**${environments[env]} ${chapter}.${++statements}**${title ? ` (${title})` : ""}.`;
          return `<div class="statement statement-${env}"${id}>\n\n${heading}\n`;
        })
        .replace(reference, link),
    display(part) {
      const number = `${chapter}.${++equations}`;
      let anchors = "";
      const math = part
        .replace(/\\label\{([^}]+)\}/g, (_, label) => {
          anchors += `<span id="${label}"></span>`;
          return `\\tag{${number}}`;
        })
        .replace(
          /\\eqref\{([^}]+)\}/g,
          (_, label) => `\\text{(${labels.get(label)?.number ?? "??"})}`,
        );
      return anchors ? `${anchors}\n\n${math}` : math;
    },
  });
}

/** Markdown-it rule that numbers a note's statements as it is rendered. */
export function configureLatex(md, notesDir) {
  md.core.ruler.after("normalize", "latex-refs", (state) => {
    const path = state.env.relativePath ?? "";
    if (path.split("/").length !== 4 || /\/(index|print)\.md$/.test(path))
      return;
    const folder = join(notesDir, dirname(path));
    const notes = readdirSync(folder)
      .filter((f) => f.endsWith(".md") && f !== "index.md")
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      .map((f) => ({
        slug: basename(f, ".md"),
        source: readFileSync(join(folder, f), "utf8"),
      }));
    const slug = basename(path, ".md");
    state.src = toWeb(
      state.src,
      notes.findIndex((n) => n.slug === slug) + 1,
      indexNotes(notes),
      (entry, label) =>
        entry.slug === slug ? `#${label}` : `./${entry.slug}.md#${label}`,
    );
  });
}
