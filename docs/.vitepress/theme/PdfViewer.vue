<script setup lang="ts">
// Reads a collection's typeset PDF inside the site, using PDF.js.
import { useData, withBase } from "vitepress";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from "vue";
import { titleKey } from "../title-key.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import "pdfjs-dist/legacy/web/pdf_viewer.css";

interface OutlineItem {
  title: string;
  dest: string | unknown[] | null;
  depth: number;
  /** Where the entry points: a page index and a height in PDF units. */
  at?: { page: number; y: number };
}

const { frontmatter } = useData();
const file = computed(() => withBase(frontmatter.value.pdf));

const container = ref<HTMLDivElement>();
const searchBox = ref<HTMLInputElement>();
const status = ref<"loading" | "ready" | "missing">("loading");
const page = ref(1);
const pages = ref(0);
const scale = ref("1");
const percent = ref(100);
const outline = ref<OutlineItem[]>([]);
const showOutline = ref(false);
const query = ref("");
const matches = ref({ current: 0, total: 0 });
const history = ref<number[]>([]);
const outlineList = ref<HTMLElement>();
/** The outline entry for the section at the top of the view. */
const current = ref(-1);

// PDF.js objects are not made reactive: Vue's proxies break their internals.
const viewer = shallowRef<any>(null);
const bus = shallowRef<any>(null);
const links = shallowRef<any>(null);
let loading: any = null;

onMounted(async () => {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const web = await import("pdfjs-dist/legacy/web/pdf_viewer.mjs");
  if (!container.value) return;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const eventBus = new web.EventBus();
  const linkService = new web.PDFLinkService({
    eventBus,
    externalLinkTarget: web.LinkTarget.BLANK,
  });
  const findController = new web.PDFFindController({ eventBus, linkService });
  const pdfViewer = new web.PDFViewer({
    container: container.value,
    eventBus,
    linkService,
    findController,
  });
  linkService.setViewer(pdfViewer);

  // Remember the place before every jump (reference, contents or outline).
  const jump = linkService.goToDestination.bind(linkService);
  linkService.goToDestination = (dest: any) => {
    history.value.push(container.value!.scrollTop);
    return jump(dest);
  };

  eventBus.on("pagesinit", () => {
    // 100%, unless a full-size A4 page (794px) would not fit, as on a phone.
    if (container.value!.clientWidth < 810) scale.value = "page-width";
    pdfViewer.currentScaleValue = scale.value;
    status.value = "ready";
  });
  eventBus.on("pagechanging", (e: any) => (page.value = e.pageNumber));
  eventBus.on("scalechanging", (e: any) => {
    percent.value = Math.round(e.scale * 100);
    follow();
  });
  eventBus.on("updatefindmatchescount", (e: any) => {
    matches.value = e.matchesCount;
  });
  eventBus.on("updatefindcontrolstate", (e: any) => {
    matches.value = e.matchesCount;
  });

  try {
    loading = pdfjs.getDocument({ url: file.value });
    const document = await loading.promise;
    pages.value = document.numPages;
    pdfViewer.setDocument(document);
    linkService.setDocument(document);
    viewer.value = pdfViewer;
    bus.value = eventBus;
    links.value = linkService;

    const flatten = (items: any[], depth: number): OutlineItem[] =>
      items.flatMap((item) => [
        { title: item.title, dest: item.dest, depth },
        ...flatten(item.items, depth + 1),
      ]);
    const items = flatten((await document.getOutline()) ?? [], 0);
    await Promise.all(
      items.map(async (item) => {
        const dest =
          typeof item.dest === "string"
            ? await document.getDestination(item.dest)
            : item.dest;
        if (!dest) return;
        item.at = {
          page: await document.getPageIndex(dest[0]),
          y: dest[1]?.name === "XYZ" ? dest[3] : Infinity,
        };
      }),
    );
    outline.value = items;
    follow();
    showOutline.value = window.innerWidth >= 1100 && outline.value.length > 0;
  } catch {
    status.value = "missing";
  }
});

/**
 * Marks the last entry that starts near the top of the view or above it. An
 * entry chosen in the outline stays marked while it is still near the top, even
 * if a subsection starts just below it.
 */
let frame = 0;
let chosen = -1;
function follow() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    if (!viewer.value || !container.value) return;
    const top = container.value.scrollTop;
    const limit = top + 120;
    let found = -1;
    for (const [i, { at }] of outline.value.entries()) {
      const view = at && viewer.value.getPageView(at.page);
      if (!view) continue;
      const within =
        at.y === Infinity
          ? 0
          : view.viewport.convertToViewportPoint(0, at.y)[1];
      const start = view.div.offsetTop + within;
      if (start > limit) break;
      found = i;
      if (i === chosen && start >= top - 20) break;
    }
    current.value = found;
  });
}

// Keep the marked entry in sight without moving anything but the outline.
watch([current, showOutline], async () => {
  await nextTick();
  const list = outlineList.value;
  const entry = list?.children[current.value] as HTMLElement | undefined;
  if (!list || !entry || !showOutline.value) return;
  const above = entry.offsetTop < list.scrollTop;
  const below =
    entry.offsetTop + entry.offsetHeight > list.scrollTop + list.clientHeight;
  if (above || below) list.scrollTop = entry.offsetTop - list.clientHeight / 3;
});

/** A contents entry with its math typeset, or null to show it as it is. */
function typeset(title: string) {
  const [, number = "", text] = /^([\d.]+\s+)?(.*)$/s.exec(title)!;
  const html = frontmatter.value.mathTitles?.[titleKey(text)];
  return html ? number + html : null;
}

function goToPage(value: number) {
  if (!viewer.value || !value) return;
  viewer.value.currentPageNumber = Math.min(Math.max(value, 1), pages.value);
}

function zoom(steps: number) {
  if (!viewer.value) return;
  viewer.value.updateScale({ steps });
  scale.value = "custom";
}

function fit() {
  if (viewer.value && scale.value !== "custom") {
    viewer.value.currentScaleValue = scale.value;
  }
}

function open(item: OutlineItem) {
  chosen = outline.value.indexOf(item);
  links.value?.goToDestination(item.dest);
  if (window.innerWidth < 800) showOutline.value = false;
}

function back() {
  const top = history.value.pop();
  if (top !== undefined) container.value!.scrollTop = top;
}

function find(type: "" | "again", previous = false) {
  bus.value?.dispatch("find", {
    source: window,
    type,
    query: query.value,
    caseSensitive: false,
    entireWord: false,
    highlightAll: true,
    findPrevious: previous,
  });
}

/** Prints the file itself, so the output is the typeset PDF. */
function print() {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  frame.src = file.value;
  frame.onload = () => {
    try {
      frame.contentWindow!.focus();
      frame.contentWindow!.print();
    } catch {
      window.open(file.value, "_blank");
    }
  };
  document.body.append(frame);
}

function keys(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key === "f") {
    event.preventDefault();
    searchBox.value?.focus();
    searchBox.value?.select();
  } else if (
    event.altKey &&
    event.key === "ArrowLeft" &&
    history.value.length
  ) {
    event.preventDefault();
    back();
  }
}

/**
 * Pinch to zoom the pages rather than the whole site. A trackpad pinch arrives
 * as a wheel event with Ctrl set (gesture events in Safari), and a phone sends
 * two touches. PDF.js rounds the scale to two decimals, so small steps are
 * held until they add up to one.
 */
let held = 1;
function pinch(factor: number, x: number, y: number) {
  const pdf = viewer.value;
  if (!pdf) return;
  held *= factor;
  const now = pdf.currentScale;
  const next = Math.min(Math.max(now * held, 0.25), 6);
  if (Math.round(next * 100) === Math.round(now * 100)) return;
  pdf.updateScale({
    scaleFactor: next / now,
    origin: [x, y],
    drawingDelay: 300,
  });
  scale.value = "custom";
  held = 1;
}

function wheel(event: WheelEvent) {
  if (!event.ctrlKey) return;
  event.preventDefault();
  // Cap each step, so one notch of a mouse wheel does not leap.
  const delta = Math.min(Math.max(event.deltaY, -25), 25);
  pinch(Math.exp(-delta / 100), event.clientX, event.clientY);
}

let spread = 0;
function touch(event: TouchEvent) {
  if (event.touches.length !== 2) {
    spread = 0;
    return;
  }
  event.preventDefault();
  const [a, b] = [event.touches[0], event.touches[1]];
  const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  if (spread) {
    pinch(
      distance / spread,
      (a.clientX + b.clientX) / 2,
      (a.clientY + b.clientY) / 2,
    );
  }
  spread = distance;
}

let gestureScale = 1;
function gesture(event: any) {
  event.preventDefault();
  // On iPhone and iPad the touch events above already handle the pinch.
  if (!spread && event.type === "gesturechange") {
    pinch(event.scale / gestureScale, event.clientX, event.clientY);
  }
  gestureScale = event.scale;
}

let resize: ResizeObserver | undefined;
onMounted(() => {
  window.addEventListener("keydown", keys);
  resize = new ResizeObserver(fit);
  if (container.value) resize.observe(container.value);

  const el = container.value!;
  const active = { passive: false };
  el.addEventListener("wheel", wheel, active);
  for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"]) {
    el.addEventListener(type, touch as EventListener, active);
  }
  el.addEventListener("gesturestart", gesture);
  el.addEventListener("gesturechange", gesture);
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", keys);
  resize?.disconnect();
  cancelAnimationFrame(frame);
  loading?.destroy();
});
</script>

<template>
  <div class="Pdf">
    <div class="Pdf-bar" role="toolbar" aria-label="PDF viewer">
      <div class="Pdf-group">
        <button
          type="button"
          class="Pdf-icon"
          aria-label="Contents"
          title="Contents"
          :aria-pressed="showOutline"
          :disabled="!outline.length"
          @click="showOutline = !showOutline"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M9 4v16" />
          </svg>
        </button>
        <!-- Only offered once there is somewhere to go back to. -->
        <button
          v-if="history.length"
          type="button"
          class="Pdf-icon"
          aria-label="Back to where you were"
          title="Back to where you were (Alt+Left)"
          @click="back"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 14 4 9l5-5" />
            <path d="M4 9h11a5 5 0 0 1 0 10h-4" />
          </svg>
        </button>
      </div>
      <div class="Pdf-group">
        <button
          type="button"
          aria-label="Previous page"
          @click="goToPage(page - 1)"
        >
          ‹
        </button>
        <input
          class="Pdf-page"
          type="number"
          min="1"
          :max="pages"
          :value="page"
          aria-label="Page number"
          @change="goToPage(Number(($event.target as HTMLInputElement).value))"
        />
        <span>/ {{ pages }}</span>
        <button
          type="button"
          aria-label="Next page"
          @click="goToPage(page + 1)"
        >
          ›
        </button>
      </div>
      <div class="Pdf-group">
        <button type="button" aria-label="Zoom out" @click="zoom(-1)">−</button>
        <select v-model="scale" aria-label="Zoom" @change="fit">
          <option value="1">100%</option>
          <option value="page-width">Fit width</option>
          <option value="page-fit">Fit page</option>
          <!-- Listed only while in use, so 100% is not offered twice. -->
          <option v-if="scale === 'custom'" value="custom">
            {{ percent }}%
          </option>
        </select>
        <button type="button" aria-label="Zoom in" @click="zoom(1)">+</button>
      </div>
      <form
        class="Pdf-group"
        role="search"
        @submit.prevent="find('again', false)"
      >
        <input
          ref="searchBox"
          v-model="query"
          class="Pdf-search"
          type="search"
          placeholder="Search in PDF"
          aria-label="Search in PDF"
          @input="find('')"
          @keydown.enter.shift.prevent="find('again', true)"
        />
        <span v-if="query" aria-live="polite">
          {{ matches.current }}/{{ matches.total }}
        </span>
        <button
          type="button"
          aria-label="Previous match"
          :disabled="!matches.total"
          @click="find('again', true)"
        >
          ↑
        </button>
        <button
          type="submit"
          aria-label="Next match"
          :disabled="!matches.total"
        >
          ↓
        </button>
      </form>
      <div class="Pdf-group Pdf-end">
        <button type="button" @click="print">Print</button>
        <a :href="file" :download="`${frontmatter.title}.pdf`">Download</a>
      </div>
    </div>

    <div class="Pdf-body">
      <nav
        v-show="showOutline"
        ref="outlineList"
        class="Pdf-outline"
        aria-label="PDF contents"
      >
        <button
          v-for="(item, i) in outline"
          :key="i"
          type="button"
          :style="{ paddingLeft: `${0.75 + item.depth * 0.9}rem` }"
          :aria-current="i === current ? 'location' : undefined"
          @click="open(item)"
        >
          <span v-if="typeset(item.title)" v-html="typeset(item.title)"></span>
          <template v-else>{{ item.title }}</template>
        </button>
      </nav>
      <div class="Pdf-pane">
        <div
          ref="container"
          class="Pdf-container"
          tabindex="0"
          @scroll.passive="follow"
        >
          <div class="pdfViewer"></div>
        </div>
        <p v-if="status === 'loading'" class="Pdf-note">Loading the PDF…</p>
        <p v-else-if="status === 'missing'" class="Pdf-note">
          This PDF has not been built yet. Run <code>npm run pdf</code>.
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.Pdf {
  display: flex;
  flex-direction: column;
  height: calc(100vh - var(--vp-nav-height));
  height: calc(100dvh - var(--vp-nav-height));
}
.Pdf-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 1.25rem;
  padding: 0.5rem 1rem;
  border-bottom: 1px solid var(--vp-c-divider);
  font-size: 0.875rem;
}
.Pdf-group {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.Pdf-end {
  margin-left: auto;
}
.Pdf button,
.Pdf select,
.Pdf input,
.Pdf a {
  min-width: 2rem;
  height: 2rem;
  padding: 0 0.6rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font: inherit;
  line-height: 1.9rem;
}
.Pdf .Pdf-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  padding: 0;
}
.Pdf-icon svg {
  width: 1.1rem;
  height: 1.1rem;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.Pdf button:hover:not(:disabled),
.Pdf a:hover {
  border-color: var(--vp-c-brand-1);
}
.Pdf button:disabled {
  opacity: 0.4;
}
.Pdf button[aria-pressed="true"] {
  color: var(--vp-c-brand-1);
}
.Pdf a {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}
.Pdf .Pdf-page {
  width: 4rem;
  text-align: center;
}
.Pdf .Pdf-search {
  width: 12rem;
}
.Pdf-body {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
}
.Pdf-outline {
  position: relative;
  width: 17rem;
  flex-shrink: 0;
  overflow-y: auto;
  border-right: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  padding: 0.5rem 0;
}
.Pdf .Pdf-outline button {
  display: block;
  width: 100%;
  height: auto;
  border: 0;
  border-radius: 0;
  text-align: left;
  line-height: 1.4;
  padding-block: 0.35rem;
  font-size: 0.85rem;
}
.Pdf-outline button:hover {
  color: var(--vp-c-brand-1);
}
.Pdf .Pdf-outline button[aria-current] {
  color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  box-shadow: inset 3px 0 0 var(--vp-c-brand-1);
}
.Pdf-pane {
  position: relative;
  flex: 1;
  min-width: 0;
}
/* Thin scrollbars with no track, in the theme's colours. */
.Pdf-outline,
.Pdf-container {
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--vp-c-text-2) 35%, transparent)
    transparent;
}
/* PDF.js requires an absolutely positioned scroll container. */
.Pdf-container {
  position: absolute;
  inset: 0;
  overflow: auto;
  /* One finger scrolls; two are handled by the viewer. */
  touch-action: pan-x pan-y;
  background: var(--vp-c-bg-alt);
}
.Pdf-note {
  position: absolute;
  inset: 2rem 1rem auto;
  text-align: center;
  color: var(--vp-c-text-2);
}
@media (max-width: 800px) {
  .Pdf-bar {
    gap: 0.4rem 0.6rem;
    padding: 0.4rem 0.6rem;
  }
  .Pdf-outline {
    position: absolute;
    inset: 0 auto 0 0;
    z-index: 2;
    width: min(17rem, 85%);
  }
  .Pdf .Pdf-search {
    width: 7.5rem;
  }
  /* Two rows on a phone: scrolling and pinching cover what is hidden. */
  .Pdf [aria-label="Previous page"],
  .Pdf [aria-label="Next page"],
  .Pdf select,
  .Pdf .Pdf-end button {
    display: none;
  }
  .Pdf .Pdf-page {
    width: 3.25rem;
  }
}
</style>
