import type { Theme } from "vitepress";
import DefaultTheme from "vitepress/theme-without-fonts";
import Layout from "./Layout.vue";
import Landing from "./Landing.vue";
import PdfViewer from "./PdfViewer.vue";
import PrintPage from "./PrintPage.vue";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "katex/dist/katex.min.css";
import "./library.css";
import "./math.css";

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component("landing", Landing);
    app.component("print-collection", PrintPage);
    app.component("pdf-viewer", PdfViewer);
  },
} satisfies Theme;
