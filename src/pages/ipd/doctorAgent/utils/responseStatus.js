// response_to_treatment.status colours, matching the nursing portal's dot coding.
// Statuses outside this map (Post-Op Note, Progress Note, anything added later) stay neutral.
var RESPONSE_DOT_COLORS = {
  "critical changes": "#dc2626",
  "requires monitoring": "#d97706",
  "stable progress": "#16a34a",
  improving: "#16a34a",
  stable: "#2563eb",
  worsening: "#dc2626",
};

export var RESPONSE_DOT_NEUTRAL = "#94a3b8";

export function responseDotColor(status) {
  if (!status || typeof status !== "string") return RESPONSE_DOT_NEUTRAL;
  return RESPONSE_DOT_COLORS[status.trim().toLowerCase()] || RESPONSE_DOT_NEUTRAL;
}
