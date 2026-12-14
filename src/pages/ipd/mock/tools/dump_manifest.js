/* eslint-env node */
/* eslint-disable no-console */
// Prints the stylus written pages + document asset list as JSON for render_assets.py.
// Run from the repo root: node src/pages/ipd/mock/tools/dump_manifest.js > /tmp/manifest.json
require(require.resolve("sucrase/register", { paths: [process.cwd()] }));
const path = require("path");
const F = path.resolve("src/pages/ipd/mock/fixtures");

const req = (n) => require(path.join(F, n));
const out = { pages: [], docs: [] };
const add = (title, bag) => {
  if (!bag || !Array.isArray(bag.smartIpdFiles) || !bag.smartIpdFiles.length) return;
  out.pages.push({ title, date: bag.date || bag.time, period: bag.timePeriod || "", files: bag.smartIpdFiles, values: bag.reviewedData || bag.ocrData || {} });
};
req("progressNotes.js").buildProgressNotes("stylus").forEach((r) => add("Progress Note", r.progressNotes));
req("consultantNotes.js").buildConsultantNotes("stylus").forEach((r) => add("Consultant Note", r.consultationNotes));
req("otNotes.js").buildOtNotes("stylus").forEach((r) => add("OT Note", r.otNotes));
req("crossReferral.js").buildCrossReferrals("stylus").forEach((r) => add("Cross Referral", r.crossReferral));
add("Admission Assessment", req("assessment.js").buildAssessment("stylus").assessment);
const ds = req("dischargeSummary.js").buildDischargeSummary("stylus");
add("Discharge Summary", ds);
const lab = req("labResults.js"), mr = req("medicalRecords.js");
out.docs = [...(lab.LAB_ASSETS || []), ...(mr.MEDICAL_RECORD_ASSETS || [])];
console.log(JSON.stringify(out));
