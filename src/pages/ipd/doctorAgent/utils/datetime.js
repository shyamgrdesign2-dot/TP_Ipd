// Some GenX nursing fields carry the hospital's local (IST) wall clock but are serialised with
// a "Z" suffix, e.g. fluid balance's recorded_at "2026-07-28T15:24:00.000Z" is 15:24 IST, not
// 20:54. Parsing those as UTC pushes every timestamp 5½ hours into the future, so the marker is
// dropped and the value is read as local time.
//
// This is a workaround for the serialisation, not a rule for the API: progress_at on the same
// daily-progress payload is genuinely UTC and must keep converting. Apply it per field.
export function asLocalWallClock(value) {
  if (!value || typeof value !== "string") return value || "";
  return value.replace(/(?:Z|[+-]00:?00)$/i, "");
}
