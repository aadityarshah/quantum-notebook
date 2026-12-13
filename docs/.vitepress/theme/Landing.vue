<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { withBase } from "vitepress";
import { data as collections, type Collection } from "../collections.data";

// Subject > area > collection, in the order collections first appear. Only
// subjects and areas that have a collection exist here.
const subjects = computed(() => {
  const out: {
    slug: string;
    title: string;
    areas: { slug: string; title: string; items: Collection[] }[];
  }[] = [];
  for (const c of collections) {
    let s = out.find((x) => x.slug === c.subject.slug);
    if (!s) out.push((s = { ...c.subject, areas: [] }));
    let a = s.areas.find((x) => x.slug === c.area.slug);
    if (!a) s.areas.push((a = { ...c.area, items: [] }));
    a.items.push(c);
  }
  return out;
});

// Filtering needs at least two subjects to mean anything. Everything is
// rendered up front, so the list is complete without JavaScript.
const selected = ref("");
onMounted(() => {
  const wanted = new URLSearchParams(location.search).get("subject") ?? "";
  if (subjects.value.some((s) => s.slug === wanted)) selected.value = wanted;
});
function choose(slug: string) {
  selected.value = slug;
  const url = new URL(location.href);
  if (slug) url.searchParams.set("subject", slug);
  else url.searchParams.delete("subject");
  history.replaceState(null, "", url);
}
const shown = (slug: string) => !selected.value || selected.value === slug;
</script>

<template>
  <main class="Landing">
    <h1>Library</h1>

    <div
      v-if="subjects.length > 1"
      class="filter"
      role="group"
      aria-label="Filter by subject"
    >
      <button type="button" :aria-pressed="!selected" @click="choose('')">
        All
      </button>
      <button
        v-for="s in subjects"
        :key="s.slug"
        type="button"
        :aria-pressed="selected === s.slug"
        @click="choose(s.slug)"
      >
        {{ s.title }}
      </button>
    </div>

    <section v-for="s in subjects" v-show="shown(s.slug)" :key="s.slug">
      <h2>{{ s.title }}</h2>
      <div v-for="a in s.areas" :key="a.slug" class="area">
        <h3>{{ a.title }}</h3>
        <ul>
          <li v-for="c in a.items" :key="c.dir">
            <a :href="withBase(c.notes[0].link)">{{ c.title }}</a>
          </li>
        </ul>
      </div>
    </section>
  </main>
</template>
