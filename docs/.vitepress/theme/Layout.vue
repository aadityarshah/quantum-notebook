<script setup lang="ts">
import DefaultTheme from "vitepress/theme-without-fonts";
import { useRoute } from "vitepress";
import { nextTick, onBeforeUnmount, onMounted, watch } from "vue";

const { Layout } = DefaultTheme;
const route = useRoute();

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
    <Layout />
  </div>
</template>
