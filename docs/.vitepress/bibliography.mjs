/**
 * A small reader for BibTeX files. Each collection may have a references.bib
 * beside its notes, cited with \cite{key}.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** The value that starts at `at`: {braced}, "quoted" or a bare word. */
function readValue(source, at) {
  const open = source[at];
  if (open !== "{" && open !== '"') {
    const bare = /^[^,}\s]*/.exec(source.slice(at))[0];
    return [bare, at + bare.length];
  }
  let depth = 0;
  for (let i = at + 1; i < source.length; i++) {
    const c = source[i];
    if (c === "\\") i++;
    else if (c === "{") depth++;
    else if (depth === 0 && c === (open === "{" ? "}" : '"'))
      return [source.slice(at + 1, i), i + 1];
    else if (c === "}") depth--;
  }
  return [source.slice(at + 1), source.length];
}

/** Map of key -> { field: value }. */
export function parseBib(source) {
  const entries = new Map();
  for (const start of source.matchAll(/@(\w+)\s*\{\s*([^,\s}]+)\s*,/g)) {
    if (/^(comment|string|preamble)$/i.test(start[1])) continue;
    const fields = {};
    let at = start.index + start[0].length;
    for (;;) {
      const name = /^[\s,]*([\w-]+)\s*=\s*/.exec(source.slice(at));
      if (!name) break;
      const [value, end] = readValue(source, at + name[0].length);
      fields[name[1].toLowerCase()] = value.replace(/\s+/g, " ").trim();
      at = end;
    }
    entries.set(start[2], fields);
  }
  return entries;
}

export function readBib(folder) {
  const file = join(folder, "references.bib");
  return existsSync(file) ? parseBib(readFileSync(file, "utf8")) : new Map();
}

/** "Jozsa, Richard and David Deutsch" -> "Richard Jozsa and David Deutsch". */
function names(list) {
  const all = list.split(/\s+and\s+/).map((name) => {
    const [last, first] = name.split(/,\s*/);
    return first ? `${first} ${last}` : last;
  });
  return all.length > 2
    ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`
    : all.join(" and ");
}

/**
 * The parts of a printed reference, still in BibTeX's LaTeX. `italic` marks up
 * the title of the journal or book.
 */
export function describe(fields, italic) {
  const venue = fields.journal ?? fields.booktitle;
  const volume = fields.volume
    ? ` ${fields.volume}${fields.number ? `(${fields.number})` : ""}`
    : "";
  const source = [
    venue && `${italic(venue)}${volume}`,
    fields.pages?.replace(/-+/g, "–"),
    fields.publisher ?? fields.school ?? fields.institution,
  ]
    .filter(Boolean)
    .join(", ");
  const year = fields.year ? ` (${fields.year})` : "";
  const text = [
    fields.author && names(fields.author),
    fields.title && (venue ? fields.title : italic(fields.title)),
    `${source}${year}`.trim(),
  ]
    .filter(Boolean)
    .map((part) => part.replace(/\.$/, ""))
    .join(". ");
  const url =
    fields.url ?? (fields.doi && `https://doi.org/${fields.doi}`) ?? "";
  return { text: `${text}.`, url };
}
