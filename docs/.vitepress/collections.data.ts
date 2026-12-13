import { dirname, join } from "node:path";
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
}

declare const data: Collection[];
export { data };

export default {
  // Re-run when a note or index changes during `vitepress dev`.
  watch: ["../../notes/**/*.md"],
  load(): Collection[] {
    return readCollections(notesDir);
  },
};
