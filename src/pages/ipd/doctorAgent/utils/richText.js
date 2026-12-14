import DOMPurify from "dompurify";

// The nursing portal stores clinical-note fields (observations / interventions / plan) as
// rich text, so the daily-progress API can return HTML in any of them. We keep only the
// emphasis and structural tags — every style/class/font/color the editor emitted is dropped
// so the text inherits Dr Agent card typography.
var ALLOWED_TAGS = [
  "b",
  "strong",
  "i",
  "em",
  "u",
  "br",
  "p",
  "ul",
  "ol",
  "li",
];

// Tags outside the allow-list (span, div, font…) are unwrapped, not removed — DOMPurify's
// KEEP_CONTENT default preserves their text.
export function sanitizeRichText(html) {
  if (!html || typeof html !== "string") return "";
  // No USE_PROFILES here — it would override ALLOWED_TAGS and let styling attributes through.
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ALLOWED_TAGS,
    ALLOWED_ATTR: [],
  });
}

// A tag or an entity (&nbsp;, &amp;…) means the value came from the rich-text editor and must
// be rendered as markup instead of literal text.
export function looksLikeHtml(value) {
  if (!value || typeof value !== "string") return false;
  return /<[a-z][\s\S]*>/i.test(value) || /&[a-z]+;|&#\d+;/i.test(value);
}
