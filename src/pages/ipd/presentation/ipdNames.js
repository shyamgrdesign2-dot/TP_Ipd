// Display only: "Sheela" and "Dr Sheela" both read "Dr. Sheela". Empty stays "-".
export const withDr = (name) => {
  const clean = String(name ?? "").trim();
  if (!clean || /^(n\/a|--?)$/i.test(clean)) return "-";
  return `Dr. ${clean.replace(/^dr\.?\s+/i, "")}`;
};
