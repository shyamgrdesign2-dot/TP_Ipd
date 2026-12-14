/**
 * richTextPlain: plain text of a saved rich-text value (slate nodes or a string), paragraphs
 * joined by ", ". For short notes shown inline after a finding: "Pallor: Present (note)".
 */
export default function richTextPlain(value) {
  if (value == null) return "";
  if (typeof value === "string") return value.trim();
  const leaf = (node) =>
    typeof node?.text === "string" ? node.text : Array.isArray(node?.children) ? node.children.map(leaf).join("") : "";
  const blocks = Array.isArray(value) ? value : [value];
  return blocks
    .map((block) => leaf(block).trim())
    .filter(Boolean)
    .join(", ");
}
