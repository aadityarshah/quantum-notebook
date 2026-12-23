<script setup lang="ts">
import { Content, onContentUpdated, useData, withBase } from "vitepress";
import { computed, nextTick, onMounted } from "vue";
import { data as collections } from "../collections.data";
import "./print.css";

const { page } = useData();
const first = computed(() => {
  const dir = page.value.relativePath.split("/").slice(0, 3).join("/");
  return collections.find((c) => c.dir === dir)?.notes[0].link;
});

/** Point links between notes at the matching heading on this page. */
function resolveLinks() {
  for (const a of document.querySelectorAll<HTMLAnchorElement>(
    '.Print a[href^="#link:"]',
  )) {
    const [, slug, anchor] = a.getAttribute("href")!.split(":");
    const section = document.getElementById(slug);
    // A heading repeated across notes gets a numeric suffix on this page.
    const target = [...(section?.querySelectorAll("[id]") ?? [])].find(
      (el) => el.id.replace(/-\d+$/, "") === anchor,
    );
    a.setAttribute("href", `#${target?.id ?? slug}`);
  }
}

/** Paper cannot scroll, so shrink any display equation wider than the page. */
function fitEquations() {
  for (const block of document.querySelectorAll<HTMLElement>(
    ".Print .katex-display",
  )) {
    const math = block.querySelector<HTMLElement>(":scope > .katex");
    if (!math) continue;
    math.style.fontSize = "";
    const ratio = block.clientWidth / block.scrollWidth;
    if (ratio < 1) {
      const size = parseFloat(getComputedStyle(math).fontSize);
      math.style.fontSize = `${size * ratio * 0.98}px`;
    }
  }
}

async function prepare() {
  await nextTick();
  await document.fonts.ready;
  resolveLinks();
  fitEquations();
}

const print = () => window.print();

onMounted(prepare);
onContentUpdated(prepare);
</script>

<template>
  <main class="Print">
    <div class="Print-bar">
      <a v-if="first" :href="withBase(first)">Back to the notes</a>
      <button type="button" @click="print">Save as PDF</button>
    </div>
    <div class="Print-scroll">
      <article class="vp-doc Print-sheet"><Content /></article>
    </div>
  </main>
</template>
