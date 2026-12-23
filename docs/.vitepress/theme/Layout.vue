<script setup lang="ts">
import DefaultTheme from "vitepress/theme-without-fonts";
import { useData, useRoute, withBase } from "vitepress";
import { computed, nextTick, onBeforeUnmount, onMounted, watch } from "vue";
import { data as collections } from "../collections.data";

const { Layout } = DefaultTheme;
const route = useRoute();
const { page } = useData();

/**
 * The collection being read. Under the sidebar it links to the typeset PDF's
 * reader, or to the browser print page when no PDF has been built.
 */
const current = computed(() => {
  const dir = page.value.relativePath.split("/").slice(0, 3).join("/");
  return collections.find((c) => c.dir === dir);
});

/**
 * Display equations wider than the column scroll sideways. Only those get a
 * tab stop, so keyboard users can scroll them (WCAG 2.1.1) without every
 * equation becoming a stop. Re-run when the page, viewport or fonts change.
 */
let frame = 0;
function markScrollableEquations() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    for (const el of document.querySelectorAll<HTMLElement>(".katex-display")) {
      if (el.scrollWidth > el.clientWidth) el.tabIndex = 0;
      else el.removeAttribute("tabindex");
    }
  });
}
onMounted(() => {
  markScrollableEquations();
  window.addEventListener("resize", markScrollableEquations);
  document.fonts?.ready.then(markScrollableEquations);
});
onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  window.removeEventListener("resize", markScrollableEquations);
});
watch(
  () => route.path,
  () => nextTick(markScrollableEquations),
);
</script>

<template>
  <div class="library">
    <Layout>
      <template v-if="current" #sidebar-nav-after>
        <a
          class="print-link"
          :href="withBase(`${current.link}${current.pdf ? 'pdf' : 'print'}`)"
          >{{ current.pdf ? "Read as PDF" : "Print as PDF" }}</a
        >
      </template>
    </Layout>
  </div>
</template>
