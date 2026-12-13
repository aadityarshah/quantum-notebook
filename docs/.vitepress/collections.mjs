import { readdirSync, readFileSync, existsSync } from "node:fs";
import { basename, join } from "node:path";
import { texToPlainText } from "./math.mjs";

/**
 * The source tree is `notes/<subject>/<area>/<collection>/`, e.g.
 * `notes/quantum-science-and-technology/quantum-physics/intro-to-quantum-physics/`.
 * A collection is a folder at that depth that contains an `index.md` and at
 * least one note. The index is metadata only: `title`, `subject`, `area` and
 * an optional `order`. Subject and area must slugify to the folder names above
 * the collection, so the folders stay the single source of truth for URLs.
 * Subjects and areas have no pages of their own.
 */

/** Minimal reader for the flat `key: value` frontmatter used by the indexes. */
function readFrontmatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const data = {};
  for (const line of (match?.[1] ?? "").split(/\r?\n/)) {
    const pair = line.match(/^([\w-]+):\s*(.*)$/);
    if (pair) data[pair[1]] = pair[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return data;
}

/** Inline TeX in a heading becomes plain text, e.g. `$\delta(x)$` -> `δ(x)`. */
const plainHeading = (text) =>
  text
    .replace(/\$([^$]+)\$/g, (_, tex) => texToPlainText(tex))
    .replace(/[*_`]/g, "")
    .trim();

function readNote(directory, file) {
  const source = readFileSync(join(directory, file), "utf8");
  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---/, "");
  const title = body.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const slug = basename(file, ".md");
  const sections = [...body.matchAll(/^##\s+(.+)$/gm)].map((m) =>
    plainHeading(m[1]),
  );
  return { slug, title: plainHeading(title ?? slug), sections };
}

/** "Quantum Science and Technology" -> "quantum-science-and-technology". */
export const slugify = (text) =>
  text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const folders = (path) =>
  readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

/** All collections under `notesDir`, by `order`, with notes in filename order. */
export function readCollections(notesDir) {
  const collections = [];
  for (const subject of folders(notesDir)) {
    for (const area of folders(join(notesDir, subject))) {
      for (const name of folders(join(notesDir, subject, area))) {
        const folder = join(notesDir, subject, area, name);
        const indexFile = join(folder, "index.md");
        if (!existsSync(indexFile)) continue;
        const meta = readFrontmatter(readFileSync(indexFile, "utf8"));
        const where = `${subject}/${area}/${name}/index.md`;
        for (const [key, slug] of [
          ["subject", subject],
          ["area", area],
        ]) {
          if (!meta[key] || slugify(meta[key]) !== slug) {
            throw new Error(
              `${where}: \`${key}\` must be set and slugify to "${slug}" (got "${meta[key] ?? ""}")`,
            );
          }
        }
        const dir = `${subject}/${area}/${name}`;
        const notes = readdirSync(folder)
          .filter((f) => f.endsWith(".md") && f !== "index.md")
          .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
          .map((file, i) => ({
            ...readNote(folder, file),
            number: String(i + 1).padStart(2, "0"),
            link: `/${dir}/${basename(file, ".md")}`,
          }));
        if (notes.length === 0) continue;
        collections.push({
          dir,
          link: `/${dir}/`,
          title: meta.title ?? name,
          subject: { slug: subject, title: meta.subject },
          area: { slug: area, title: meta.area },
          order: Number(meta.order ?? 1000),
          notes,
        });
      }
    }
  }
  return collections.sort(
    (a, b) => a.order - b.order || a.dir.localeCompare(b.dir),
  );
}
