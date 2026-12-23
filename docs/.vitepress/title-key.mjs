/**
 * A heading as compared between the source and a PDF bookmark, which loses
 * accents such as hats and the marks that stand for sub- and superscripts.
 */
export const titleKey = (text) =>
  text.normalize("NFKD").replace(/[\u0300-\u036f\u20d0-\u20ff^_{}()\s]/g, "");
