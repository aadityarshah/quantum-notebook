# Library

This repository contains my learning notes on quantum science and technology: quantum mechanics, quantum computing, quantum information, materials, devices, and related topics.

The aim is to build a clear, connected understanding of the quantum world and the technologies built around it.

The Library is an open collection of academic notes, to be published at <https://aadityarshah.github.io/library/>. It is at an early stage and the initial material is written by Aaditya Shah; corrections and contributions are welcome. Notes and original writing are licensed under CC BY 4.0 (`LICENSE-CONTENT.txt`), code under MIT (`LICENSE`). Some figures in `assets/` have unconfirmed sources; see `assets/README.md`.

## Project Status

🚧 Under development.

Currently, there are two collections, on quantum physics and on quantum computing and information. The website has search, light and dark modes and, for each collection, a typeset PDF with a viewer inside the site.

## How to use?

To only read the notes, open the website and pick a collection. The rest of this section is for running it on your own system and writing notes.

### Setting up

You will need [Node.js](https://nodejs.org) (version 22 is used on GitHub). For the PDFs, you will also need:

- [Pandoc](https://pandoc.org)
- a LaTeX distribution with LuaLaTeX and `latexmk`, such as [MiKTeX](https://miktex.org) or TeX Live, including the `quantikz` package (with MiKTeX, `latexmk` also needs Perl)
- ImageMagick or `dwebp`, only if a note uses a WebP image

Clone the repository by

```bash
git clone https://github.com/aadityarshah/quantum-notebook
```

Install the dependencies from inside the repository by

```bash
npm ci
```

Then start writing by

```bash
npm run write
```

This builds the PDFs, starts the website on your system (the address is printed in the terminal, usually `http://localhost:5173`) and rebuilds a collection's PDF every time you save one of its notes. Press `Ctrl+C` to stop it. If you do not want the PDFs, use `npm run dev` instead, which needs only Node.js.

Restart either command after adding a new note or collection. With `npm run dev`, restart it after editing a note too.

### All commands

| Command                        | What it does                                                      |
| ------------------------------ | ----------------------------------------------------------------- |
| `npm run write`                | Website, with the PDF rebuilt on every save                       |
| `npm run dev`                  | Website only                                                      |
| `npm run pdf`                  | Builds every PDF into `pdf/`                                      |
| `npm run pdf -- <folder name>` | Builds the PDF of one collection, e.g. `intro-to-quantum-physics` |
| `npm run build`                | Builds the website for publishing                                 |
| `npm run preview`              | Serves the built website                                          |
| `npm run check`                | Runs formatting, Markdown, math and build checks                  |
| `npm run format`               | Fixes formatting                                                  |

`npm run dev` and `npm run build` do not rebuild PDFs. They use whatever is already in `pdf/`.

## Writing notes

The notes live in `notes/<subject>/<area>/<collection>/`, for example `notes/quantum-science-and-technology/quantum-physics/intro-to-quantum-physics/`. This tree is the only place where notes should be edited. URLs mirror the folders.

### Adding a note

Add a Markdown file with a number at the start of its name, such as `08-new-topic.md`, and begin it with a `#` title. The number decides its place in the sidebar and its chapter number in the PDF. Headings need not be numbered by hand, as the PDF numbers them itself.

Math is written in LaTeX, using `$...$` inside a line and `$$...$$` on its own lines. Images are kept in `assets/` and referred to relative to the note:

```html
<img
  src="../../../../assets/figure.png"
  alt="What the figure shows"
  width="390"
/>
```

### Adding a collection

Create a new folder for it with numbered notes and an `index.md` containing only the following:

```yaml
---
title: Introduction to Quantum Physics
subject: Quantum Science and Technology
area: Quantum Physics
order: 1
---
```

`subject` and `area` must match the names of the folders above the collection. `order` is optional. The home page lists it automatically.

### Definitions, theorems and references within notes

These are written as in LaTeX and numbered automatically, the same way on the website and in the PDF.

```latex
\begin{definition}[Hilbert space]\label{def:hilbert}
A complete inner product space.
\end{definition}

$$
\langle \psi | \psi \rangle = 1 \label{eq:norm}
$$

By \cref{def:hilbert} and \eqref{eq:norm}, ...
```

The environments are `definition`, `theorem`, `lemma`, `proposition`, `corollary`, `postulate`, `example`, `remark` and `proof`. It shall be noted that `\begin` and `\end` must be on their own lines.

| Command              | Shows          |
| -------------------- | -------------- |
| `\ref{def:hilbert}`  | 3.1            |
| `\cref{def:hilbert}` | Definition 3.1 |
| `\eqref{eq:norm}`    | (3.4)          |

One can also link to any heading, in the same note or in another note of the collection. The PDF adds the section and page number to such links.

```markdown
[text](#a-heading-in-this-note)
[text](./05-mathematical-formalism.md#generalized-ehrenfest-theorem)
```

### Citing works

Put a `references.bib` file (ordinary BibTeX) in the collection's folder, beside its notes:

```bibtex
@book{nc2000,
  author    = {Michael A. Nielsen and Isaac L. Chuang},
  title     = {Quantum Computation and Quantum Information},
  publisher = {Cambridge University Press},
  year      = {2000}
}
```

Then write `\cite{nc2000}`, or `\cite{key1,key2}` for more than one. Works are numbered in the order they are first cited. Each web page lists what it cites, and the PDF ends with one bibliography. Accented letters are best typed directly, as in "Schrödinger".

### Circuit diagrams

A circuit drawn with characters in a `text` code block is shown as it is on the website. For the PDF, add its [`quantikz`](https://ctan.org/pkg/quantikz) version to [`scripts/pdf/circuits.mjs`](./scripts/pdf/circuits.mjs), along with a small piece of the drawing by which it can be recognised. Without this it stays plain text in the PDF, and some characters may be missing.

## Reading the PDF

Open any note and choose "Read as PDF" below the sidebar. The viewer has a contents panel which follows your place, search, zoom (buttons or pinching), print and download. After following a reference, the back arrow (or `Alt+Left`) returns you to where you were. If no PDF has been built, the sidebar offers "Print as PDF", which prints from the browser.

## If something goes wrong

- **The PDF fails to build.** LaTeX is stricter than the website, so a note may display well and still fail. The terminal shows the error and the path of the full log (`.pdf-build/<collection>/book.log`).
- **A warning says nothing is labelled, or `references.bib` has no entry.** Check the spelling of the label or key. The website shows `??` in its place.
- **A change does not appear.** Restart the command, then reload the page.
- **A number looks old.** If an edit changed the numbering used by another note, restart the command.

## Repository Structure

```text
quantum-notebook/
├── .github/workflows/     # Checks, PDF build and GitHub Pages deployment
├── .githooks/pre-push     # Local checks before pushing
├── assets/                # Images used by the notes
├── docs/
│   ├── .vitepress/        # Site configuration, theme and PDF viewer
│   ├── public/            # Site icon
│   └── index.md           # Website home page
├── notes/                 # The notes: <subject>/<area>/<collection>/
├── scripts/
│   ├── pdf/               # Notes to LaTeX to PDF
│   ├── check-math.mjs     # Validates the math
│   ├── print-pages.mjs    # Print and PDF viewer pages
│   └── sync-docs.mjs      # Copies notes into the site before building
├── package.json           # Commands and dependencies
└── README.md
```

`docs/content/`, `pdf/` and `.pdf-build/` are generated and never committed. The title page of each PDF takes its author name from [`scripts/pdf/build.mjs`](./scripts/pdf/build.mjs).

## Website and checks

The notes are published as a VitePress site on GitHub Pages, served from `/<repository name>/` (the workflow sets `LIBRARY_BASE`; locally the site is at `/`). Deployment happens on pushing to `main` and builds the PDFs as well. If a PDF fails to build there, the site is still deployed, with "Print as PDF" for that collection. Pull requests run formatting, Markdown linting, a full site build and the PDF build.

To run the checks before every push, enable the repository hook once:

```bash
git config core.hooksPath .githooks
```

Contributions and corrections are welcome through pull requests.

## AI Disclosure

All the notes are written by me. The newer tooling of this repository (the website redesign, the PDF build, the PDF viewer, the LaTeX-style commands and citations) and the instructions for them above were implemented using Anthropic's Claude.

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
