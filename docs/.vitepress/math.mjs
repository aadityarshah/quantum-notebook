import { katex } from "@mdit/plugin-katex";
import katexLib from "katex";

/** Macros shared by the site build and the validator. */
export const macros = {
  "\\ket": "\\mathord{|#1\\rangle}",
  "\\bra": "\\mathord{\\langle#1|}",
};

/** KaTeX options shared by the site build and the validator. */
export const katexOptions = {
  throwOnError: true,
  strict: "error",
  macros,
  // KaTeX output contains the TeX source (incl. "{{"), which Vue would try to
  // compile as an interpolation unless the root element is v-pre.
  transformer: (content) => content.replace(/^<(\w+)/, "<$1 v-pre"),
};

const entities = { "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"' };
const decode = (s) => s.replace(/&(?:lt|gt|amp|quot);/g, (m) => entities[m]);
const escapeHtml = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Parse the flat MathML string KaTeX emits into a small tree. */
function parseMathML(src) {
  const root = { tag: "root", children: [] };
  const stack = [root];
  for (const tok of src.match(/<[^>]+>|[^<]+/g) ?? []) {
    const top = stack[stack.length - 1];
    if (tok.startsWith("</")) stack.pop();
    else if (tok.startsWith("<")) {
      const node = { tag: /^<([\w:-]+)/.exec(tok)?.[1] ?? "", children: [] };
      top.children.push(node);
      if (!tok.endsWith("/>")) stack.push(node);
    } else top.children.push(decode(tok));
  }
  return root;
}

function nodeText(n) {
  if (typeof n === "string") return n;
  const c = n.children;
  const wrap = (x) =>
    x.tag === "mrow" && x.children.length > 1
      ? `(${nodeText(x)})`
      : nodeText(x);
  switch (n.tag) {
    case "annotation":
    case "mspace":
      return "";
    case "semantics":
      return nodeText(c[0]);
    case "mfrac":
      return `${wrap(c[0])}/${wrap(c[1])}`;
    case "msub":
      return `${nodeText(c[0])}_${wrap(c[1])}`;
    case "msup":
      return `${nodeText(c[0])}^${wrap(c[1])}`;
    case "msubsup":
      return `${nodeText(c[0])}_${wrap(c[1])}^${wrap(c[2])}`;
    case "mover":
    case "munder":
    case "munderover":
      return nodeText(c[0]); // accents such as \hat: keep the base only
    case "msqrt":
      return `√(${c.map(nodeText).join("")})`;
    default:
      return c.map(nodeText).join("");
  }
}

/** Plain-text reading of a TeX fragment, used for outline entries. */
export function texToPlainText(tex) {
  const mml = katexLib.renderToString(tex, {
    output: "mathml",
    throwOnError: false,
    macros,
  });
  return nodeText(parseMathML(mml))
    .replace(/[\u200b\u2061-\u2064]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Renders a page for the local search index. Math is reduced to plain text so
 * section titles and snippets are readable instead of containing KaTeX markup.
 * Use as `themeConfig.search.options._render`.
 */
export function renderForSearch(src, env, md) {
  env.searchIndex = true;
  const html = md.render(src, env);
  return env.frontmatter?.search === false ? "" : html;
}

/**
 * Registers the KaTeX plugin. Inline math inside headings additionally gets
 * `ignore-header` (VitePress's outline skips it) plus a hidden plain-text twin
 * that the outline reads instead. The rendered heading keeps its MathML.
 */
export function configureMath(md) {
  md.use(katex, katexOptions);

  md.core.ruler.push("math_in_heading", (state) => {
    const t = state.tokens;
    for (let i = 0; i < t.length - 1; i++) {
      if (t[i].type !== "heading_open" || t[i + 1].type !== "inline") continue;
      for (const child of t[i + 1].children ?? []) {
        if (child.type === "math_inline")
          child.meta = { ...child.meta, heading: true };
      }
    }
  });

  for (const rule of ["math_inline", "math_block"]) {
    const render = md.renderer.rules[rule];
    md.renderer.rules[rule] = (tokens, idx, options, env, self) => {
      const token = tokens[idx];
      if (env?.searchIndex)
        return ` ${escapeHtml(texToPlainText(token.content))} `;
      const html = render(tokens, idx, options, env, self);
      if (!token.meta?.heading) return html;
      const alt = escapeHtml(texToPlainText(token.content));
      return (
        html.replace('class="katex"', 'class="katex ignore-header"') +
        `<span class="math-outline-text" v-pre>${alt}</span>`
      );
    };
  }
}
