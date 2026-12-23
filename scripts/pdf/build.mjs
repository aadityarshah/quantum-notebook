/**
 * Typesets each collection as a book: notes -> Pandoc -> LuaLaTeX.
 *
 *   npm run pdf                 build every collection into pdf/
 *   npm run pdf -- <name>       build one collection (its folder name)
 *   npm run write               dev server that rebuilds the PDF on each save
 */
import { execFileSync, spawn } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  watch,
  writeFileSync,
} from "node:fs";
import { basename, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readBib } from "../../docs/.vitepress/bibliography.mjs";
import { readCollections } from "../../docs/.vitepress/collections.mjs";
import { writePrintPages } from "../print-pages.mjs";
import { toBook, unwrapHeadings } from "./markdown.mjs";

const AUTHOR = "Aaditya Shah";

const root = fileURLToPath(new URL("../../", import.meta.url));
process.chdir(root);
const here = "scripts/pdf";
const args = process.argv.slice(2);
const dev = args.includes("--dev");
const only = args.filter((a) => !a.startsWith("--"));

/** LaTeX cannot include WebP, so convert it with whichever tool is present. */
function convertWebp(from, to) {
  for (const [tool, toolArgs] of [
    ["dwebp", [from, "-o", to]],
    ["magick", [from, to]],
  ]) {
    try {
      execFileSync(tool, toolArgs, { stdio: "ignore" });
      return;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  throw new Error(`Install dwebp or ImageMagick to convert ${from}`);
}

function build(collection) {
  const name = basename(collection.dir);
  const work = join(".pdf-build", name);
  mkdirSync(work, { recursive: true });
  mkdirSync("pdf", { recursive: true });

  const folder = join("notes", collection.dir);
  const notes = collection.notes.map(({ slug }) => ({
    slug,
    source: readFileSync(join(folder, `${slug}.md`), "utf8"),
  }));
  const image = (src) => {
    const from = resolve(folder, src);
    const webp = extname(from).toLowerCase() === ".webp";
    const file = webp ? `${basename(from, extname(from))}.png` : basename(from);
    if (webp) convertWebp(from, join(work, file));
    else copyFileSync(from, join(work, file));
    return file;
  };
  const { markdown, warnings } = toBook(notes, image, readBib(folder));
  writeFileSync(join(work, "book.md"), markdown);

  const date = new Date().toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
  execFileSync(
    "pandoc",
    [
      join(work, "book.md"),
      "-o",
      join(work, "book.tex"),
      "--standalone",
      "--from=markdown+tex_math_dollars+raw_attribute+lists_without_preceding_blankline",
      "--top-level-division=chapter",
      "--number-sections",
      "--toc",
      "--toc-depth=1",
      `--lua-filter=${here}/filter.lua`,
      `--include-in-header=${here}/preamble.tex`,
      ...[
        "documentclass=report",
        "classoption=11pt",
        "papersize=a4",
        "geometry:margin=30mm",
        "secnumdepth=2",
        "colorlinks=true",
        "linkcolor=blue",
        "toccolor=black",
        "urlcolor=blue",
      ].flatMap((v) => ["-V", v]),
      "-M",
      `title=${collection.title}`,
      "-M",
      `subtitle=${collection.subject.title} · ${collection.area.title}`,
      "-M",
      `author=${AUTHOR}`,
      "-M",
      `date=${date}`,
    ],
    { stdio: "inherit" },
  );

  const tex = join(work, "book.tex");
  writeFileSync(tex, unwrapHeadings(readFileSync(tex, "utf8")));

  const log = () => readFileSync(join(work, "book.log"), "utf8");
  try {
    execFileSync(
      "latexmk",
      [
        "-g",
        "-lualatex",
        "-interaction=nonstopmode",
        "-halt-on-error",
        "book.tex",
      ],
      { cwd: work, stdio: "ignore" },
    );
  } catch (error) {
    if (error.code === "ENOENT") throw new Error("latexmk is not installed");
    const lines = log().split(/\r?\n/);
    const at = lines.findIndex((line) => line.startsWith("!"));
    throw new Error(
      `LaTeX failed (full log: ${join(work, "book.log")})\n${lines.slice(at, at + 8).join("\n")}`,
    );
  }
  const missing = new Set(log().match(/Missing character: There is no ./g));
  for (const m of missing)
    warnings.push(`the font cannot print "${m.slice(-1)}"`);

  const out = join("pdf", `${name}.pdf`);
  copyFileSync(join(work, "book.pdf"), out);
  if (dev) publish(name);
  for (const warning of warnings) console.warn(`  warning: ${warning}`);
  console.log(`pdf: ${relative(root, resolve(out))}`);
}

/** Makes a rebuilt PDF visible to the running dev server. */
function publish(name) {
  mkdirSync("docs/content/public/pdf", { recursive: true });
  copyFileSync(`pdf/${name}.pdf`, `docs/content/public/pdf/${name}.pdf`);
}

/** Builds the named collections (all of them by default). */
function buildAll(names) {
  let failed = false;
  for (const collection of readCollections("notes")) {
    if (names.length && !names.includes(basename(collection.dir))) continue;
    try {
      build(collection);
    } catch (error) {
      failed = true;
      console.error(`pdf: ${basename(collection.dir)}: ${error.message}`);
    }
  }
  return failed;
}

if (!dev) process.exit(buildAll(only) ? 1 : 0);

// Writing mode: build, start the dev server, then rebuild on every save.
execFileSync(process.execPath, ["scripts/sync-docs.mjs"], { stdio: "inherit" });
buildAll(only);
spawn(
  process.execPath,
  [
    "node_modules/vitepress/bin/vitepress.js",
    "dev",
    "docs",
    ...args.filter((a) => a.startsWith("--port=")),
  ],
  { stdio: "inherit" },
);

const changed = new Set();
let timer;
watch("notes", { recursive: true }, (_, file) => {
  if (!/\.(md|bib)$/.test(file ?? "")) return;
  changed.add(file.replaceAll("\\", "/"));
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const files = [...changed];
    changed.clear();
    try {
      // Keep the web preview in step with the PDF.
      for (const f of files) {
        if (basename(f) === "index.md" || !existsSync(join("notes", f)))
          continue;
        mkdirSync(join("docs/content", f, ".."), { recursive: true });
        copyFileSync(join("notes", f), join("docs/content", f));
      }
      await writePrintPages("notes", "docs/content");
      buildAll([...new Set(files.map((f) => f.split("/")[2]))]);
    } catch (error) {
      console.error(`pdf: ${error.message}`);
    }
  }, 800);
});
