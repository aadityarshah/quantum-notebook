// Validates the math in the note collections with the same Markdown pipeline
// and KaTeX options as the site build. Exits 1 on any error.
//
//   node scripts/check-math.mjs [--root <dir>]   (default: repository root)
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { createMarkdownRenderer } from "vitepress";
import katex from "katex";
import { configureMath, katexOptions } from "../docs/.vitepress/math.mjs";

const args = process.argv.slice(2);
const rootIdx = args.indexOf("--root");
const root = resolve(rootIdx >= 0 ? args[rootIdx + 1] : ".");

// Every note under notes/<subject>/<area>/<collection>/.
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? walk(join(dir, entry.name))
      : entry.name.endsWith(".md")
        ? [join(dir, entry.name)]
        : [],
  );
const files = walk(join(root, "notes")).sort();

const md = await createMarkdownRenderer(root, { config: configureMath }, "/");

const errors = [];
const warnings = [];
const report = (list, file, line, kind, msg) =>
  list.push(
    `${relative(root, file).replaceAll("\\", "/")}:${line}  [${kind}] ${msg}`,
  );

let mathCount = 0;

for (const file of files) {
  const source = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const lines = source.split("\n");
  const tokens = md.parse(source, {});

  /** Walk block + inline tokens; yield [token, 0-based start line of its block]. */
  const visit = (list, blockStart = 0) => {
    for (const t of list) {
      const start = t.map ? t.map[0] : blockStart;
      if (t.type === "math_block" || t.type === "math_inline") {
        checkMath(t, start);
      } else if (t.type === "text" && t.content.includes("$")) {
        const line = findLine(start, t.map?.[1], t.content.trim().slice(0, 30));
        const escaped = (lines[line - 1].match(/\\\$/g) ?? []).length;
        if ((t.content.match(/\$/g) ?? []).length <= escaped) continue; // only escaped \$
        report(
          errors,
          file,
          line,
          "delimiter",
          `unmatched or malformed "$" in text: ${JSON.stringify(t.content.trim().slice(0, 60))}`,
        );
      }
      if (t.children) visit(t.children, start);
    }
  };

  const findLine = (start, end, needle) => {
    const stop = Math.min(end ?? start + 1, lines.length);
    for (let i = start; i < stop; i++)
      if (needle && lines[i].includes(needle)) return i + 1;
    return start + 1;
  };

  const checkMath = (t, start) => {
    mathCount++;
    const display = t.type === "math_block";
    try {
      // \label and \eqref are resolved by latex.mjs before KaTeX sees them.
      const tex = t.content
        .replace(/\\label\{[^}]+\}/g, "")
        .replace(/\\eqref\{[^}]+\}/g, "(0)");
      katex.renderToString(tex, {
        ...katexOptions,
        displayMode: display,
      });
    } catch (e) {
      let line = start + 1;
      if (display) {
        const pos = typeof e.position === "number" ? e.position : 0;
        // content starts on the line after the opening fence
        line = start + 2 + (t.content.slice(0, pos).split("\n").length - 1);
      } else {
        line = findLine(start, undefined, t.content.trim().slice(0, 25));
      }
      report(
        errors,
        file,
        line,
        "katex",
        String(e.rawMessage ?? e.message).split("\n")[0],
      );
    }
    // Heuristics for typos that are valid TeX (warnings only).
    const body = t.content.replace(
      /\\begin\{[^}]*\}[\s\S]*?\\end\{[^}]*\}/g,
      "",
    );
    const line = display
      ? start + 2
      : findLine(start, undefined, t.content.trim().slice(0, 25));
    if (/\\\\[A-Za-z]/.test(body))
      report(
        warnings,
        file,
        line,
        "suspicious",
        `"\\\\" directly followed by letters (\\\\phi?): ${JSON.stringify(t.content.trim().slice(0, 50))}`,
      );
    if (/<[a-z]{2,}/.test(t.content))
      report(
        warnings,
        file,
        line,
        "suspicious",
        `"<" followed by letters (<leq?): ${JSON.stringify(t.content.trim().slice(0, 50))}`,
      );
  };

  visit(tokens);

  // Display fences: `$$` lines (outside code fences) must pair up.
  let inCode = false;
  let open = null;
  lines.forEach((l, i) => {
    if (/^\s*(>\s*)*(```|~~~)/.test(l)) inCode = !inCode;
    if (inCode || !/^\s*(>\s*)*\$\$\s*$/.test(l)) return;
    open = open === null ? i + 1 : null;
  });
  if (open !== null)
    report(
      errors,
      file,
      open,
      "delimiter",
      'opening "$$" fence is never closed',
    );
}

for (const w of warnings) console.warn(`warning  ${w}`);
for (const e of errors) console.error(`error    ${e}`);
console.log(
  `check-math: ${files.length} notes, ${mathCount} math expressions, ${errors.length} error(s), ${warnings.length} warning(s)`,
);
process.exit(errors.length ? 1 : 0);
