---
title: Contribute
sidebar: false
aside: false
outline: false
description: How to report corrections, propose notes, and the standards notes are held to.
---

# Contribute

The Library is developed in the open on
[GitHub](https://github.com/aadityarshah/library). The source of every note is
a plain Markdown file, so contributing needs no tools beyond a text editor and
Git.

## Corrections

Corrections are the most useful contribution at this stage. Open an
[issue](https://github.com/aadityarshah/library/issues) that names the note, the
section and what is wrong. If you are comfortable with it, a pull request with
the fix is welcome too.

## New notes and collections

Please open an issue to propose a new note or collection before writing it, so
that scope and notation can be agreed first. A collection is a folder of numbered
notes with an `index.md` describing it, placed at
`notes/<subject>/<area>/<collection>/`; the site picks it up automatically and
creates the subject and area if they are new.

## Roles

Three roles are kept distinct, because they will matter as the Library grows.

- **Author:** wrote the material and is credited for it.
- **Reviewer:** checked correctness, notation and references. Reviewing a note
  does not make someone its author.
- **Maintainer:** looks after a collection and decides what is merged.
  Maintaining a collection does not make someone the author of everything in it.

At present Aaditya Shah is the author of all existing material and its only
maintainer. This section describes how roles will be assigned, not a team that
already exists.

## Editorial standards

These are the starting standards for review. They draw on how the existing notes
are written and on what the automated checks enforce, and they can change
through discussion.

- **Correctness first.** Statements, signs and factors are checked. Claims that
  rest on a source cite it, and the note ends with a reference list where it
  uses one.
- **One notation per collection.** Notation follows the collection's first note
  and stays consistent. Shared macros such as `\ket` and `\bra` are defined once
  in the site configuration rather than redefined per note.
- **Structure.** Each note has one level-one heading, which is the note title.
  Headings then descend one level at a time, never skipping a level.
- **Mathematics.** Inline mathematics uses single dollar signs and display
  mathematics uses double dollar signs. A literal dollar sign is written `\$`.
- **Figures.** Every image has descriptive alternative text. Third-party
  figures state their source and licence, or are not used.
- **Files.** Notes are numbered in reading order, for example
  `03-quantum-states-and-qubits.md`.

## Checks

Before submitting, run `npm run check`. It verifies formatting and Markdown
style, renders every mathematical expression and reports any that fail, and
builds the whole site. The same check runs on every pull request.

## Licence of contributions

By contributing, you agree that your written material is licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and that any code you
contribute is licensed under the MIT licence. Please do not submit material you
do not have the right to license; for third-party figures or excerpts, say
where they come from and under what terms.
