import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readCollections } from "./collections.mjs";

// <repo>/notes, the source of every collection.
const notesDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "notes",
);

export interface Note {
  slug: string;
  title: string;
  sections: string[];
  number: string;
  link: string;
}

export interface Group {
  slug: string;
  title: string;
}

export interface Collection {
  dir: string;
  link: string;
  title: string;
  subject: Group;
  area: Group;
  order: number;
  notes: Note[];
  /** Path of the typeset PDF, when `npm run pdf` has built it. */
  pdf?: string;
}

declare const data: Collection[];
export { data };

export default {
  // Re-run when a note or index changes during `vitepress dev`.
  watch: ["../../notes/**/*.md"],
  load(): Collection[] {
    return readCollections(notesDir).map((collection) => {
      const name = basename(collection.dir);
      const built = existsSync(join(notesDir, "..", "pdf", `${name}.pdf`));
      return { ...collection, pdf: built ? `/pdf/${name}.pdf` : undefined };
    });
  },
};
