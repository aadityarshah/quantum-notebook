# Library

This repository contains my learning notes on quantum science and technology: quantum mechanics, quantum computing, quantum information, materials, devices, and related topics.

The aim is to build a clear, connected understanding of the quantum world and the technologies built around it.

The Library is an open collection of academic notes, published at <https://aadityarshah.github.io/library/>. It is at an early stage and the initial material is written by Aaditya Shah; corrections and contributions are welcome. Notes and original writing are licensed under CC BY 4.0 (`LICENSE-CONTENT.txt`), code under MIT (`LICENSE`). Some figures in `assets/` have unconfirmed sources; see `assets/README.md`.

## Repository Structure

```text
library/
├── .github/workflows/             # PR checks and GitHub Pages deployment
├── .githooks/pre-push             # Local checks before pushing
├── docs/.vitepress/               # VitePress site configuration
├── assets/                        # Images used by the notes
├── docs/index.md                  # Website home page
├── notes/<subject>/<area>/<collection>/   # The notes
├── scripts/sync-docs.mjs          # Build-time content sync
├── package.json                   # Site and tooling commands
└── README.md
```

The `notes/` tree is the canonical source: `notes/<subject>/<area>/<collection>/`, for example `notes/quantum-science-and-technology/quantum-physics/intro-to-quantum-physics/`. VitePress builds from `docs/content/`, a build-time copy of the notes, assets and landing page that is ignored and never committed. URLs mirror the folders.

The website source is the VitePress configuration in `docs/.vitepress/`, the homepage at `docs/index.md`, and the build script in `scripts/`. There is no separate frontend application—the site is generated from Markdown and configuration.

The sidebar is generated from the numbered filenames, so adding a new note such as `05-new-topic.md` automatically places it in the right order. A new collection is a new folder with numbered notes and an `index.md` containing only metadata (`title`, `subject`, `area` and an optional `order`); `subject` and `area` must match the folder names above it. The landing page lists subjects, areas and collections automatically, and gains a subject filter once there is more than one subject. Images are referenced relative to the note, e.g. `../../../../assets/figure.png`. Run `npm run sync` to refresh the local VitePress content manually; `npm run dev` and `npm run build` run it automatically.

## PDFs

Each collection is also typeset as a book, with a contents page, numbered
equations and clickable references. This needs [Pandoc](https://pandoc.org),
LaTeX with `latexmk` (MiKTeX or TeX Live) and, for WebP images, ImageMagick or
`dwebp`.

```sh
npm run write   # dev server; saving a note rebuilds its collection's PDF
npm run pdf     # build every PDF into pdf/
```

The deploy workflow builds the PDFs. "Read as PDF" under the sidebar opens one
in the site's viewer (PDF.js), with contents, search, zoom, printing and
download. Without a PDF the link opens a page to print from the browser.

To refer to another part of a collection, link to its heading:
`[text](./05-mathematical-formalism.md#generalized-ehrenfest-theorem)`, or
`[text](#a-heading-in-this-note)`. The PDF adds the section and page number.

Definitions, theorems and equations are written as in LaTeX and numbered on
both the site and the PDF:

```latex
\begin{definition}[Hilbert space]\label{def:hilbert}
A complete inner product space.
\end{definition}

By \cref{def:hilbert}, ... and from \eqref{eq:norm}, ...
```

The environments are `definition`, `theorem`, `lemma`, `proposition`,
`corollary`, `postulate`, `example`, `remark` and `proof`. Put `\begin` and
`\end` on their own lines. `\ref` gives the number, `\cref` adds the name, and
`\eqref` refers to an equation with a `\label` inside its `$$` block.

A circuit drawn in a `text` block stays plain text in the PDF until it has a
`quantikz` version in `scripts/pdf/circuits.mjs`.

## Website and checks

The notes are published as a VitePress site on GitHub Pages, served from `/<repository name>/` (the workflow sets `LIBRARY_BASE`; locally the site is at `/`). Pull requests run formatting, Markdown linting, and a full site build before they can be merged.

To run the same checks before pushing, enable the repository hook once:

```bash
git config core.hooksPath .githooks
```

Contributions and corrections are welcome through pull requests.

## References

### Primary Sources

- Schrödinger, E. (1926). _Quantisierung als Eigenwertproblem (Erste Mitteilung)._ Annalen der Physik, 79, 361–376.  
  https://doi.org/10.1002/andp.19263840404

- Schrödinger, E. (1926). _Quantisierung als Eigenwertproblem (Zweite Mitteilung)._ Annalen der Physik, 79, 489–527.  
  https://doi.org/10.1002/andp.19263840602

- Schrödinger, E. (1926). _Quantisierung als Eigenwertproblem (Dritte Mitteilung)._ Annalen der Physik, 80, 437–490.  
  https://doi.org/10.1002/andp.19263851302

- Schrödinger, E. (1926). _Quantisierung als Eigenwertproblem (Vierte Mitteilung)._ Annalen der Physik, 81, 109–139.  
  https://doi.org/10.1002/andp.19263861802

- Born, M. (1926). _Zur Quantenmechanik der Stoßvorgänge._ Zeitschrift für Physik, 37, 863–867.  
  https://doi.org/10.1007/BF01397477

- Born, M. (1926). _Quantenmechanik der Stoßvorgänge._ Zeitschrift für Physik, 38, 803–827.  
  https://doi.org/10.1007/BF01397184

### General / Supporting References

- [Physics LibreTexts](https://phys.libretexts.org/) — General reference for quantum mechanics, modern physics, and related background.
